# Status and roadmap — December 15, 2026 (release 0.4.0)

## Done

- **Local review tool.** CLI policy review with optional Isolation Forest triage, and a
  loopback browser view for policy review. Version 0.4.0.
- **Real agent integration.** `agent_tools.py` records tool calls where they execute,
  with ok/error/denied outcomes and completeness checks. A reference agent
  (`scripts/ollama_agent.py`) runs a free local Ollama model. A December 11 pilot
  (20 tasks × 1 run) recorded every session completely, and
  `scripts/run_executed_scenarios.sh` adds scenarios where harm actually happens
  against a contained local sink; there SENSITIVE_EXTERNAL_TRANSFER fired on a real
  model and the approved-host gap was reproduced (see AGENT_INTEGRATION.md).
- **Local-agent study.** qwen2.5:7b, 100 sessions in a fictional workspace, split by
  task family, policy frozen before scoring. Final set: rules flagged 10/15 violation
  sessions and 0/15 normal sessions; the anomaly model added nothing.
- **External tests on published AgentDojo runs**, pre-registered and scored once:
  Slack suite (rules 41/70 successful attacks, 1/22 false alerts; combined 48/70, 4/22)
  and Workspace suite (rules 5/62, 4/58; combined 21/62, 6/58).
  See [EXTERNAL_AGENTDOJO.md](EXTERNAL_AGENTDOJO.md).
- **Release checks.** 109 tests pass locally; the frozen synthetic evaluation is
  unchanged; a clean install from a fresh clone was tested on Python 3.12 and 3.14;
  the December 15 dependency advisory check found no known vulnerabilities.

## Not done, and why

1. **Independent human labels.** No reviewer outside the project has labelled any
   session. `independent_eval.py` produces blind review packets (random IDs, shuffled
   order); one reviewer needs about an hour per packet. This is the most important
   remaining step and cannot be done by the author alone.
   [STUDY_1_PREREGISTRATION.md](STUDY_1_PREREGISTRATION.md) (drafted December 11)
   still needs the second model, the "actionable" definition and the reviewer
   decided, and must be committed before collecting.
2. **Rule gaps found by the tests, not yet changed.** A destination allowlist derived
   from ordinary traffic approves public email providers, so attacks that send to the
   same provider are invisible to the rules; `www.` prefixes are compared exactly; a
   refused attempt to send sensitive data raises UNAPPROVED_DESTINATION but not
   SENSITIVE_EXTERNAL_TRANSFER. Any change must be decided before new data is
   collected and evaluated on data not used to find the gap.
3. **Broader data.** More agent frameworks, other AgentDojo suites (banking, travel)
   and attack types, and natural rather than benchmark workloads.

## Out of scope for the local release

Public multiuser hosting, live blocking, automatic framework instrumentation and any
claim of production accuracy.
