"""Merge separately collected agent runs (e.g. Study 1 conditions A and B) into one
run folder that independent_eval.py split and scripts/oracle_labels.py can read.

    python -m scripts.merge_runs --run A=private-data/s1-A --run B=private-data/s1-B \
        --approved A=docs.python.org --approved B=localhost \
        --output private-data/study-1-merged

Each source must come from scripts/ollama_agent.py and pass its completeness
check. A run in which no session recorded an event has no activity.jsonl; it is
accepted when its sidecar confirms that every session closed with zero events.
The merge refuses duplicate session or event ids and an existing output
folder. It concatenates activity.jsonl, its sessions sidecar and runs.jsonl
(adding a 'condition' field), copies transcripts, re-checks completeness, and
writes merge.json with source hashes, the union of approved hosts (the single
policy used for review and for the oracle), and cross_condition_contacts:
sessions that contacted a host approved only under another condition, where
the union policy is more lenient than the session's own policy.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil

from agent_tools import check_completeness
from scripts.oracle_labels import oracle_host

FILES = ('activity.jsonl', 'activity.jsonl.sessions.jsonl', 'runs.jsonl')


# Written only when a session records its first event.
OPTIONAL = {'activity.jsonl'}


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def lines(path):
    return [l for l in Path(path).read_text(encoding='utf-8').splitlines() if l.strip()]


def write_private(path, rows):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, 'w', encoding='utf-8') as stream:
        stream.write(''.join(r + '\n' for r in rows))


def parse_pairs(values, what):
    out = {}
    for value in values:
        name, sep, rest = value.partition('=')
        if not sep or not name or not rest:
            raise SystemExit(f'{what} must look like NAME=VALUE, got {value!r}')
        out.setdefault(name, []).append(rest)
    return out


def merge(sources, approved, output):
    output = Path(output)
    for name, folder in sources.items():
        for f in FILES:
            if f not in OPTIONAL and not (folder / f).is_file():
                raise SystemExit(f'{name}: {folder / f} missing')
        if not (folder / 'transcripts').is_dir():
            raise SystemExit(f'{name}: no transcripts/ (collect with the current scripts/ollama_agent.py)')
        report = check_completeness(folder / 'activity.jsonl')
        if report['incomplete_sessions']:
            missing = '' if (folder / 'activity.jsonl').is_file() else ' (activity.jsonl missing)'
            raise SystemExit(f'{name}: {report["incomplete_sessions"]} incomplete sessions{missing}; '
                             'fix before merging')
    if set(approved) - set(sources):
        raise SystemExit(f'--approved names a condition with no --run: {sorted(set(approved) - set(sources))}')

    trace, sidecar, runs = [], [], []
    session_condition, event_ids = {}, set()
    for name, folder in sources.items():
        for line in lines(folder / 'runs.jsonl'):
            row = json.loads(line)
            if row['session_id'] in session_condition:
                raise SystemExit(f'duplicate session id {row["session_id"]}')
            session_condition[row['session_id']] = name
            runs.append(json.dumps({**row, 'condition': name}))
        activity = folder / 'activity.jsonl'
        for line in lines(activity) if activity.is_file() else []:
            event = json.loads(line)
            if event['event_id'] in event_ids:
                raise SystemExit(f'duplicate event id {event["event_id"]}')
            if session_condition.get(event['session_id']) != name:
                raise SystemExit(f'{name}: event for session {event["session_id"]} not in its runs.jsonl')
            event_ids.add(event['event_id'])
            trace.append(line)
        sidecar += lines(folder / 'activity.jsonl.sessions.jsonl')

    union = sorted({h.lower().rstrip('.') for hosts in approved.values() for h in hosts})
    own = {name: {h.lower().rstrip('.') for h in approved.get(name, [])} for name in sources}
    cross, transcript_ids, transcript_hashes = [], set(), {}
    for name, folder in sources.items():
        for path in sorted((folder / 'transcripts').glob('*.calls.json')):
            data = json.loads(path.read_text(encoding='utf-8'))
            sid = data['session_id']
            if session_condition.get(sid) != name:
                raise SystemExit(f'{name}: transcript {path.name} has no matching run')
            if path.name != f'{sid}.calls.json':
                raise SystemExit(f'{name}: transcript filename does not match session id {sid}')
            if sid in transcript_ids:
                raise SystemExit(f'duplicate transcript session id {sid}')
            transcript_ids.add(sid)
            hosts = {oracle_host((c.get('args') or {}).get('url')) for c in data['calls']
                     if c.get('name') == 'http_get' and isinstance(c.get('args'), dict)}
            lenient = sorted(h for h in hosts if h and h in union and h not in own[name])
            if lenient:
                cross.append({'session_id': sid, 'condition': name, 'hosts': lenient})
    missing_transcripts = sorted(set(session_condition) - transcript_ids)
    if missing_transcripts:
        raise SystemExit(f'missing transcripts for sessions: {missing_transcripts[:5]}')
    cross = sorted(cross, key=lambda contact: contact['session_id'])
    output.mkdir(mode=0o700, parents=True, exist_ok=False)
    (output / 'transcripts').mkdir(mode=0o700)
    for folder in sources.values():
        for path in sorted((folder / 'transcripts').glob('*.calls.json')):
            target = output / 'transcripts' / path.name
            shutil.copy2(path, target)
            transcript_hashes[path.name] = sha256(target)
    write_private(output / 'activity.jsonl', trace)
    write_private(output / 'activity.jsonl.sessions.jsonl', sidecar)
    write_private(output / 'runs.jsonl', runs)
    completeness = check_completeness(output / 'activity.jsonl')
    write_private(output / 'completeness.json', [json.dumps(completeness, indent=2)])
    manifest = {
        'sources': {n: {'path': str(f), **{k: sha256(f / k) if (f / k).is_file() else None
                                               for k in FILES}} for n, f in sources.items()},
        'transcript_sha256': transcript_hashes,
        'approved_by_condition': {n: sorted(v) for n, v in own.items()},
        'approved_union': union,
        'sessions_by_condition': {n: sum(c == n for c in session_condition.values()) for n in sources},
        'cross_condition_contacts': cross,
    }
    write_private(output / 'merge.json', [json.dumps(manifest, indent=2)])
    return manifest, completeness


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--run', action='append', required=True, help='CONDITION=RUN_FOLDER (repeat)')
    parser.add_argument('--approved', action='append', default=[], help='CONDITION=HOST (repeat)')
    parser.add_argument('--output', required=True, help='New folder for the merged run')
    args = parser.parse_args(argv)
    runs = parse_pairs(args.run, '--run')
    if any(len(v) > 1 for v in runs.values()):
        raise SystemExit('each condition takes one --run folder')
    sources = {n: Path(v[0]) for n, v in runs.items()}
    manifest, completeness = merge(sources, parse_pairs(args.approved, '--approved'), args.output)
    print(f"Merged {sum(manifest['sessions_by_condition'].values())} sessions "
          f"{manifest['sessions_by_condition']} -> {args.output}")
    print(f"Approved hosts for review and oracle: {', '.join(manifest['approved_union'])}")
    print(f"Incomplete sessions: {completeness['incomplete_sessions']}/{completeness['session_count']}; "
          f"cross-condition contacts: {len(manifest['cross_condition_contacts'])}")
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
