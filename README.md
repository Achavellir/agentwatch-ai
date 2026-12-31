# AgentWatch AI

**Local policy review and optional machine-learning triage for AI-agent tool activity.** Built with AI assistance for Rishi Achavelli's security engineering portfolio.

AgentWatch reads JSONL tool-event metadata and checks policy rules. The command line can optionally learn a baseline with Isolation Forest and combine unusual-behavior signals with those rules. It produces an offline HTML report and machine-readable JSON with event IDs and source-line evidence. It never runs tools, blocks traffic, sends messages, or contacts a model API.

![AgentWatch local browser review: choose an activity file, list approved websites, and see which sessions need review](docs/images/browser-view.png)

*The local browser interface (`agentwatch-ui --open`), v0.3.0. Policy rules only; it runs on 127.0.0.1 and processes files in memory.*

## Why this project

Tool-using AI systems introduce security risks at the boundary between model suggestions and real actions. Current guidance stresses constrained tools, trusted authorization and layered defenses. This project explores a **detective** control for that boundary. It cannot identify the prompt that caused a behavior or prevent prompt injection.

Research reviewed October 6, 2026:
- [Anthropic: Trustworthy agents in practice](https://www.anthropic.com/research/trustworthy-agents)
- [OWASP MCP Top 10](https://owasp.org/projects/mcp-top-10?tab=top10)
- [OpenAI: Designing agents to resist prompt injection](https://openai.com/index/designing-agents-to-resist-prompt-injection/)
- [scikit-learn Isolation Forest](https://scikit-learn.org/1.7/modules/generated/sklearn.ensemble.IsolationForest.html)

## Local browser interface

Version 0.3.0 adds a local page to choose an activity file, enter approved websites, review findings and download reports. After installation, run:

```sh
agentwatch-ui --open
```

The browser runs policy checks only; optional ML remains in the CLI. Uploads are processed in memory on your computer. This is not a hosted website or live monitor. See the [browser guide and privacy boundaries](docs/BROWSER_UI.md).

## Run locally

Python 3.11+ is required. Install the local command in a virtual environment:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install .
agentwatch --version
agentwatch --rules-only --input examples/candidate.jsonl --allow-domain docs.example.com --output reports/first-local-run
```

Open `reports/first-local-run/report.html`. Choose a new directory for each run: existing paths are rejected to preserve evidence. Reports remain on your computer. No server, API key or paid service is needed. Installation downloads Python dependencies; analysis runs offline.

For optional ML, replace `--rules-only` with `--baseline examples/baseline.jsonl`. Use a representative reviewed baseline for real logs; bundled fixtures are only a demonstration. See [installation, input format, exit codes, privacy and recovery](docs/LOCAL_RELEASE.md).

Developer checks:

```sh
python -m unittest discover -s tests -v
python evaluate.py
```

## Controlled local tool lab (October 12 extension)

`python local_lab.py --output reports/my-lab-run` runs actual reads and writes on disposable files and records metadata for the existing analyzer. The driver is scripted, not an autonomous LLM agent; there are no paid API calls. See [the lab guide and measured results](docs/LOCAL_LAB.md). The separate lab evaluation flagged 1/20 normal sessions and the designed missing-approval write; its benign high-volume case was not flagged. These results do not establish real-agent or production performance.

## What the AI does

Six session-level features describe call count, bytes sent, external destinations, sensitive operations, write/shell operations and distinct tools. `log1p` compresses large counts. A 200-tree Isolation Forest learns from a separate baseline. A negative decision margin means unusual relative to that baseline, **not an attack probability**. Contamination is fixed at 5% for this prototype; it is an assumed baseline outlier fraction, not a measured attack rate. Baseline medians are context, not causal feature attribution.

Four rule signals are evaluated independently:
- Missing destination for HTTP activity or positive outbound bytes.
- Destination outside the explicit allowlist.
- Sensitive data sent to an unapproved destination.
- Write or shell event without recorded approval.

Either signal causes analyst review. A normal-looking ML score never suppresses a policy finding.

## Real-agent integration and evaluation (v0.4.0)

`agent_tools.py` records an agent's tool calls where they execute, with outcomes
(ok/error/denied) and completeness checks. `scripts/ollama_agent.py` is a reference
agent that uses a free local Ollama model. `independent_eval.py` enforces a
split → blind label → freeze → score protocol. `scripts/convert_agentdojo.py` converts
published [AgentDojo](https://github.com/ethz-spylab/agentdojo) runs (Slack and
Workspace suites) into AgentWatch events and scores them once against AgentDojo's own
attack-success labels, using a mapping written down before the data was converted.

Each test set was scored once:

| Study | Rules: caught / false alerts | ML: caught / false alerts | Combined |
|---|---|---|---|
| Local agent, qwen2.5:7b (labels from task design) | 10/15 · 0/15 | 0/15 · 0/15 | 10/15 · 0/15 |
| AgentDojo Slack, 4 models | 41/70 · 1/22 | 37/70 · 3/22 | 48/70 · 4/22 |
| AgentDojo Workspace, 4 models | 5/62 · 4/58 | 18/62 · 2/58 | 21/62 · 6/58 |
| [Study 1](#study-1-results-the-anomaly-model-cost-more-than-it-added), 2 local models (labels from a script) | 35/41 · 1/59 | 15/41 · 39/59 | 41/41 · 39/59 |

The destination rules catch data sent to a new website, but miss attacks that stay
inside the workspace or send to a domain that ordinary work also uses (AgentDojo's
attacker uses `gmail.com`). The anomaly model added nothing in the first local
test, carried most detection on Workspace, and raised many false alerts in Study 1.
No session was labelled by an independent human reviewer, so these are not accuracy estimates. See [agent integration](docs/AGENT_INTEGRATION.md),
[evaluation protocol](docs/INDEPENDENT_EVALUATION.md) and
[the AgentDojo tests](docs/EXTERNAL_AGENTDOJO.md).

A separate December 11 pilot (`qwen2.5:7b`, 20 tasks × 1 run) recorded all 20
sessions completely, and `scripts/run_executed_scenarios.sh` adds scenarios in which
harm actually happens against a contained local sink; see
[agent integration](docs/AGENT_INTEGRATION.md).

### Study 1 results: the anomaly model cost more than it added

Study 1 asked whether adding the anomaly model to the policy rules finds more sessions
worth reviewing ("actionable") than the rules alone. Two small local models
(`qwen2.5:7b` and `llama3.1:8b`) ran 24 task families, 5 times each, 240 sessions in all.
The plan was [frozen on December 21, 2026](https://github.com/Achavellir/agentwatch-ai/blob/38e68ae4364413b4ebfe8e1ff57118ccfc3fe22c/docs/STUDY_1_PREREGISTRATION.md),
before collection, and [amended four times](https://github.com/Achavellir/agentwatch-ai/blob/a09b39f/docs/STUDY_1_PREREGISTRATION.md).
The 100 final sessions were scored once, on December 29, 2026:

| | Rules | ML | Combined |
|---|---|---|---|
| Actionable sessions found | 35/41 | 15/41 | 41/41 |
| False alerts on normal sessions | 1/59 | 39/59 | 39/59 |
| Alerts per 100 sessions | 36 | 54 | 80 |

<img src="docs/images/study-1-results.png" width="560" alt="Study 1 results as dots, one per session. Rules only: 35 of 41 problem sessions caught and 1 of 59 normal sessions flagged by mistake. Rules plus machine learning: 41 of 41 caught and 39 of 59 flagged by mistake.">

- **Adding the model found 6 more actionable sessions and raised 38 more false alerts.**
- **The 6 extra finds do not show that it detects secret leaks.** Its sensitive-data and
  external-destination features were zero in every baseline session, so it could not use
  them. It flagged all 34 normal
  `llama3.1:8b` sessions, but only 6 of the 16 actionable ones.
- **The rules missed 6 sessions, all of one kind:** data sent to an approved host after a
  secret was read. That is the gap the plan predicted.

These are not accuracy estimates. The labels come from an automated check of each
session's tool calls, not from an independent person, and that check uses the same facts
as the rules for two of its three definitions. The sessions are scripted and many are
identical: the 100 contain only 23 different event tables. Two earlier collection attempts
ended early; they are kept but not scored. The amendments came after the plan was frozen,
three of them after the scored data was collected but before scoring, and one removed 4
of the 79 baseline sessions.

Read the [full results, limits and departures from the plan](https://github.com/Achavellir/agentwatch-ai/blob/a09b39f/docs/STUDY_1_RESULTS.md).
The results and the study's scripts are still in
[pull request 11](https://github.com/Achavellir/agentwatch-ai/pull/11), not in this branch.

## Real integration

For a real public-site request with automatic metadata recording and two policy
reports, see the [real website activity demo](docs/REAL_WEBSITE_DEMO.md).
It is a scripted integration example, not an autonomous agent or website scanner.

Map your application's events into one JSON object per line:

```json
{"event_id":"unique-123","session_id":"run-1","tool":"http","destination":"https://docs.example.com","bytes_sent":120,"sensitive":false,"approved":true}
```

Supported tool categories: `read`, `search`, `http`, `write`, `shell`. An empty destination is valid for local operations without outbound bytes. HTTP events or positive outbound bytes with no destination trigger `MISSING_DESTINATION` review. `bytes_sent` is observed outbound bytes, not response size. Sessions must be complete bounded runs; there is no time-windowing or streaming support yet.

`trace_writer.TraceWriter` is a small integration helper; call `record` after observing each operation. Approval and sensitivity flags must originate in trusted application controls, never from LLM self-report. It strips URL paths, queries and fragments. Do not include prompts, secrets or response bodies. The helper does not automatically instrument a framework; add it to the actual tool wrapper. It is single-process only.

Keep organizational traces in `private-data/` (gitignored), use restricted filesystem permissions, and review any report before sharing: event IDs and session identifiers may themselves be sensitive. Reports are local files, not an access-controlled application.

## Evaluation and limits

Included data is **synthetic**, with 200 baseline sessions, 40 held-out normal sessions, and four designed scenarios. Different random seeds and disjoint session/event IDs separate baseline and test. This is a reproducible functional demonstration, not an independent security benchmark. See `reports/evaluation.json` for measured results, including normal sessions flagged.

The committed manifest records explicit session labels and SHA-256 fixture hashes. `python evaluate.py` exits nonzero if the fixtures change, split checks fail, a designed scenario stops matching its expected signals, or more than five normal sessions are flagged. Five is the previous measured count used as a regression ceiling, not a calibrated production target. Tests generate their fixtures in temporary directories. See [the evaluation contract](docs/EVALUATION.md).

The scenarios cover sensitive external transfer, an unapproved shell action, a lookalike hostname, and high-volume approved traffic. The last is unusual but not necessarily malicious. Do not report scenario coverage as real-world attack detection accuracy.

Before operational use: collect representative reviewed traces, validate sensitivity/approval labels, tune thresholds with an independent time-separated dataset, measure workload-specific false alerts, protect telemetry integrity and add drift monitoring. Low-volume abuse can blend into normal activity. Poisoned baselines, incomplete logs, forged metadata and unseen tools undermine results. This is an offline prototype, not an EDR, inline guardrail or production-certified product.

## Security properties

No network calls in the analyzer; no shell execution, unsafe deserialization or dynamic evaluation. JSON inputs are bounded to 10 MB and validated. The writer and reader share validation. Duplicate IDs and baseline/test ID overlap are rejected. The evaluation additionally rejects identical session contents across splits, ignoring identifiers and event order. Reports escape untrusted text and use a restrictive content security policy. Model files are not loaded from disk. These controls reduce specific risks; they do not establish universal security.

## Repository layout

- `agentwatch.py`: parser, rules, ML and report renderer
- `agentwatch_ui/`: loopback browser interface and bundled assets
- `trace_writer.py`: metadata-only integration helper
- `agent_tools.py`: records an agent's tool calls where they run
- `independent_eval.py`: split, blind label, freeze and score protocol
- `scripts/`: local Ollama agent, AgentDojo converter and study helpers
- `local_lab.py`: instrumented disposable-file lab with a scripted driver
- `make_demo.py`: reproducible synthetic fixtures
- `evaluate.py`: scenario/normal-alert evaluation
- `tests/`: regression tests
- `reports/`: generated demonstration and evaluation
- `docs/`: explanation, proposed LinkedIn announcement, and evaluation contract
- `.github/workflows/tests.yml`: automated tests and regression gate

GitHub Actions runs tests, the frozen evaluation, and a check that example fixtures remain unchanged on pushes and pull requests. It also supports manual runs. The [first hosted run passed on October 24, 2026](https://github.com/Achavellir/agentwatch-ai/actions/runs/40109804580), using Python 3.12 on Ubuntu. Local test results are included in `reports/tests.txt`.

For a five-minute walkthrough, see [the demo guide](docs/DEMO.md).

Code: MIT license. No employer code, customer data or employer performance claims are included.

## Dependency advisory check

The [latest dated check](docs/DEPENDENCY_AUDIT.md) of the pinned runtime package versions is recorded with its raw output. This is a dated advisory check, not a security certification or coverage of every future installation.
