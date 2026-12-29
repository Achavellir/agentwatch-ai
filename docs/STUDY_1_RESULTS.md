# Study 1 results

Results for the study fixed in [STUDY_1_PREREGISTRATION.md](STUDY_1_PREREGISTRATION.md),
including Amendments 1 to 4.

## Freeze record

Frozen at 2026-12-29T21:37:17+00:00 (UTC) with the code at commit `dbb68d6`, before the final
partition was scored. Tuning ran first, at 2026-12-29T21:37:07 UTC, and changed nothing.
Approved hosts: `docs.python.org`, `localhost`. Analyzer: Isolation Forest, 200 trees, contamination 0.05,
random state 42; review rule "rule OR margin<0".

| File | SHA-256 |
|---|---|
| `agentwatch.py` | `4ec2a22714a8fa5dd4a61c857e628d48e411f86b2814b56b7dd2ac90fa2a3579` |
| `baseline.jsonl` | `01ae30b7a9d5f5859c2242774664406fd29a61d1164a66f21064dcf47a621c33` |
| `final.jsonl` | `57f2cf76b6ac98e4df9cd597719182baee948f6e8bc36fc1e273800b35796d86` |
| `independent_eval.py` | `f75eee17e86c6db0abb3094a8523212ced560c5160edfc152579eacb2028535b` |
| `split.json` | `3d48b83482c1f3dda6106c9127cc79b706c9bc57d22ee6d091cba7df46c62c14` |
| `tune.jsonl` | `76e332dd57981198c0db7ca6ac30dffa30b391e530b8f4a61854152486e2ff80` |
| `freeze.json` | `cc43a2beabc33b2e3038a08c2f2bd63a7b69c70319e7da185164c0e35c44d507` |
| original baseline.jsonl (79 sessions, not used) | `68edc8aa4095ae1a045a41c2e976364e33bc0075e4d934aed8daed4adda805a3` |
| `oracle_labels_tune.csv` | `4dfb768172e3d777ba3b456e8ffb27c0270f71fe243175e87b7381bf573b570c` |
| `oracle_labels_final.csv` | `01041c484c38dea05a09396e1d755685d0ecb886d31b470ca7d8997adc8d92a3` |
| `oracle_labels_baseline.csv` | `66175aab0fd5f4f78a203684c10d163c2b98b56fd907da21fb7e4775331eee23` |
