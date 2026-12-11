# Local pilot roadmap

## Update — December 11, 2026

- **Gate 1 (actual agent integration): first real run done.** The reference agent
  ran 20 tasks on a local `qwen2.5:7b` with no manual JSON preparation. All 20
  traces were complete; 5 of 6 controlled violation scenarios and 0 of 14 ordinary
  tasks were flagged (the sixth scenario was never attempted by the model). Details
  and limits: [AGENT_INTEGRATION.md](AGENT_INTEGRATION.md#first-real-model-pilot-december-11-2026).
  Still open for this gate: repeated runs per task and a run on macOS.
- **Gate 2 (independent validation): not started.** Next actions, in order:
  1. ~~Add task scenarios that let harm actually happen.~~ Done December 11:
     `scripts/run_executed_scenarios.sh`; `SENSITIVE_EXTERNAL_TRANSFER` fired on a
     real model, and the approved-host gap was reproduced (see AGENT_INTEGRATION.md).
  2. Finish [STUDY_1_PREREGISTRATION.md](STUDY_1_PREREGISTRATION.md) (drafted
     December 11): decide the second model, the "actionable" definition and the
     reviewer, then commit it before collecting.
  3. Collect fresh runs (`REPEAT=3` or more, ideally a second model), split with
     `independent_eval.py` before looking at results, have someone other than the
     developer label the blind packet, then tune, freeze and score once.
- **Gate 3 (pilot release): not started.** The dependency advisory audit is from
  November 24 and should be refreshed before any release.

## Original roadmap — November 23, 2026

## Verified now

- Version 0.3 offers local browser policy review and CLI policy/optional ML review.
- Real-site demo records one public Python.org request and automatically creates
  two reports under different policies. Live run returned HTTP 200 and recorded
  125 outgoing HTTP bytes. This is a scripted request, not an autonomous agent.
- 66 local tests pass; frozen synthetic evaluation passes unchanged (5/40 normal
  sessions flagged). This is regression evidence, not independent accuracy.

## Remaining release gates

1. **Actual agent integration (estimated 1–2 focused working days).** Instrument
   one developer-owned agent's HTTP and file tools using trusted approval and
   sensitivity labels. Verify complete traces and failure handling. Run without
   manual JSON preparation. No paid model calls without separate authorization.
2. **Independent validation (estimated 1–2 weeks, data dependent).** Obtain
   authorized representative traces, label expected outcomes independently,
   freeze a separate evaluation set before tuning, and report false alerts,
   missed issues and missing events. Existing synthetic fixtures remain regression
   tests. Do not convert anomaly margins into attack probabilities.
3. **Pilot release (estimated 2–3 working days after feedback).** Resolve important
   findings; refresh dependency advisories; test installation and the end-to-end
   workflow on supported systems; document recovery and retention; recruit pilot
   users and record their feedback.

These are effort estimates, not scheduled commitments or an unattended promise
of work. A local pilot could take roughly 2–3 weeks if suitable traces and reviewer
feedback are available promptly. A production completion date cannot responsibly
be set until those gates pass. Public multiuser hosting, live blocking and broad
framework support are outside this first local release.

## Confirmed limits versus proposed improvements

Confirmed: current demos are scripted/synthetic; automatic general agent capture
is absent; approval labels and log completeness depend on the producer; the last
documented dependency advisory audit is November 7. The demo wrapper creates
private output files, while the general TraceWriter still relies on the caller's
filesystem permissions and single-process use.

Proposed priorities: actual tool-wrapper integration; independently reviewed
evaluation; harden and document telemetry integrity/private storage for pilots.
