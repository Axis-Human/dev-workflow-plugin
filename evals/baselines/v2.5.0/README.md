# v2.5.0 baseline (partial)

Both runs were cut short by the 5-hour usage limit, and the benchmark was stopped on purpose to save quota.
Runs that ended on that error scored 0 without grading: ignore them, and read only runs whose `error` is empty.

The two `pipeline` rows below are not comparable with a later baseline's `command` rows. A confined eval run
builds its environment from scratch, so it never inherited the `CLAUDE_CODE_WORKFLOWS=1` that `run.sh` exports
and the Workflow tool was absent — while these cases asked for a Workflow pipeline by name. Their cost and
duration measure that absence as much as the toolbox. Read them by their answers (see `evals/README.md`).

| Folder | Source run | Commit | Complete runs |
|---|---|---|---|
| `plain/` | full suite, 2026-12-13 00:00 UTC | `0267bfa` | cases 01–07: all 42. Cases 11–14 in this file all errored. |
| `command/` | `--tag command`, 2026-12-13 04:32 UTC | `b2ad742` | quick-task-command: 6. bug-fix-command: 2 with, 3 without. refactor and implement: none. |

Mean over the complete runs (score · cost per run · duration):

| Case | With plugin | Without plugin |
|---|---|---|
| quick-task | 0.78 · $0.63 · 43 s | 0.67 · $0.51 · 45 s |
| bug-fix | 0.67 · $0.46 · 38 s | 0.67 · $0.52 · 27 s |
| refactor | 0.89 · $0.42 · 31 s | 1.00 · $0.34 · 31 s |
| implement | 0.78 · $0.43 · 20 s | 1.00 · $0.31 · 21 s |
| code-review | 1.00 · $0.40 · 28 s | 1.00 · $0.41 · 26 s |
| wiki | 1.00 · $0.26 · 23 s | 0.67 · $0.13 · 13 s |
| fast-path | 1.00 · $0.15 · 6 s | 1.00 · $0.09 · 5 s |
| quick-task, pipeline | 0.67 · $2.65 · 510 s | 0.44 · $0.37 · 44 s |
| bug-fix, pipeline | 1.00 · $1.25 · 197 s | 0.67 · $0.36 · 31 s |

Each figure comes from 3 runs (2 for bug-fix pipeline with the plugin), so small score differences are noise.
