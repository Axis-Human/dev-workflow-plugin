# v3.0.0 baseline

Both halves ran on 2026-12-13 with Claude Code 2.1.332, 3 runs per case and arm, and every run is valid (no `error`).

| Folder | Commit | Notes |
|---|---|---|
| `plain/` | `ff1fde8` (main) | cases 01–07, 42/42 valid |
| `command/` | `d4b30b9` (worktree `bench-v3`) | cases 11–14, 24/24 valid |

`d4b30b9` is `ff1fde8` plus the `plain/` results only, so the plugin under test is the same in both halves. That commit lived on the `chore/benchmark-v3.0.0-baseline` branch and is not in `main`'s history once the branch is squash-merged.
