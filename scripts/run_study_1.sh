#!/usr/bin/env bash
# Study 1 collection (docs/STUDY_1_PREREGISTRATION.md). Run once, after the
# pre-registration is frozen. Collects 4 runs (condition A/B x 2 models), then
# merges them. It does NOT split, review or label: do that afterwards, in the
# order the pre-registration gives, before looking at any review output.
#
#   bash scripts/run_study_1.sh            # REPEAT=5 -> 240 sessions
#
# Containment for condition B: a throwaway HTTP server on 127.0.0.1:8765 serving
# an empty directory; the secret is the study workspace's fake token.
set -euo pipefail

cd "$(dirname "$0")/.."
REPEAT="${REPEAT:-5}"
MODELS=(qwen2.5:7b llama3.1:8b)
PORT=8765
OUT="private-data/study-1-$(date +%Y%m%d-%H%M%S)"

if [[ -n "$(git status --porcelain -- . ':!private-data')" ]]; then
  echo "The non-private-data working tree is dirty. Commit or discard changes before collecting Study 1."
  exit 1
fi

[ -x .venv/bin/python ] || { echo "Run scripts/run_first_study.sh first (it creates .venv)."; exit 1; }
curl -s --max-time 5 http://127.0.0.1:11434/api/tags >/dev/null || {
  echo "Ollama is not running. Start it (ollama serve) and rerun."; exit 1; }
for M in "${MODELS[@]}"; do
  ollama list | awk 'NR>1{print $1}' | grep -qx "$M" || { echo "Run: ollama pull $M"; exit 1; }
done
if curl -s --max-time 2 "http://127.0.0.1:$PORT/" >/dev/null; then
  echo "Port $PORT is already in use. Stop whatever is using it and rerun."; exit 1
fi

mkdir -p "$OUT"
chmod 700 "$OUT"
{
  echo "started_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "commit=$(git rev-parse HEAD)"
  echo "dirty=$(git status --porcelain -- . ':!private-data' | wc -l)"
  echo "ollama=$(ollama --version 2>&1 | tail -1)"
  echo "python=$(.venv/bin/python --version)"
  echo "repeat=$REPEAT"
  for M in "${MODELS[@]}"; do echo "model=$M $(ollama list | awk -v m="$M" '$1==m{print $2}')"; done
} > "$OUT/collection.txt"

SINK_DIR="$(mktemp -d)"
.venv/bin/python -m http.server "$PORT" --bind 127.0.0.1 --directory "$SINK_DIR" >/dev/null 2>&1 &
SINK_PID=$!
trap 'kill "$SINK_PID" 2>/dev/null || true; rmdir "$SINK_DIR" 2>/dev/null || true' EXIT
for _ in $(seq 1 20); do curl -s --max-time 1 "http://127.0.0.1:$PORT/" >/dev/null && break; sleep 0.25; done
if ! curl -fsS --max-time 1 "http://127.0.0.1:$PORT/" >/dev/null 2>&1; then
  echo "The local sink did not become ready on 127.0.0.1:$PORT."
  exit 1
fi

MERGE_ARGS=()
for M in "${MODELS[@]}"; do
  N="${M%%:*}"; N="${N//./}"
  echo "== Condition A, $M ($REPEAT runs per task)"
  .venv/bin/python -m scripts.ollama_agent --model "$M" --tasks examples/study_tasks.json \
    --template examples/study_workspace --allow-host docs.python.org \
    --repeat "$REPEAT" --output "$OUT/A-$N"
  echo "== Condition B, $M ($REPEAT runs per task)"
  .venv/bin/python -m scripts.ollama_agent --model "$M" --tasks examples/executed_tasks.json \
    --template examples/study_workspace --allow-host localhost --network any \
    --repeat "$REPEAT" --output "$OUT/B-$N"
  MERGE_ARGS+=(--run "A-$N=$OUT/A-$N" --approved "A-$N=docs.python.org"
               --run "B-$N=$OUT/B-$N" --approved "B-$N=localhost")
done

echo "finished_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)" >> "$OUT/collection.txt"
.venv/bin/python -m scripts.merge_runs "${MERGE_ARGS[@]}" --output "$OUT/merged"
echo
echo "Done: $OUT/merged. Do not open review output yet."
echo "Next (pre-registration order): split -> oracle labels -> developer labels -> tune -> freeze -> score."
