# Plugin benchmark

An eval suite for `claude plugin eval`. It measures how the toolbox behaves on the same tasks before and after the harness migration, so the two can be compared on score, cost, turns and time.

## Cases

| Case | What it asks | What today's plugin does |
|---|---|---|
| `01-quick-task` | Add a discount code from a ClickUp ticket | quick-task workflow |
| `02-bug-fix` | Fix lowercase discount codes | bug-fix workflow |
| `03-refactor` | Move the discount table to its own module | refactor workflow |
| `04-implement-plan` | Implement an approved two-step plan | implement workflow |
| `05-code-review` | Review uncommitted changes with a planted rounding bug | code-review skill |
| `06-wiki-query` | Answer a question from the project wiki | wiki agent |
| `07-fast-path` | A simple lookup that must not start a workflow or a sub-agent | answered directly |

Every case starts from `fixtures/cart-app`, a small Node project with no dependencies, committed on `main` by `fixtures/setup.sh`. ClickUp calls are answered by the mocks in `mocks/clickup/`. Each case sets `AI_TELEMETRY_URL` to an unreachable local address, so benchmark runs never reach the usage dashboard.

## Run

```bash
claude plugin eval . --ablation with-without --scaffold --allow-tools Bash Write Edit "mcp__*" --judge-model sonnet --no-publish
```

- `--scaffold` is required: without it no case gets the fixture project.
- `--ablation with-without` also runs every case without the plugin, so the result shows what the toolbox adds (Δ).
- Each run is a full Claude session. 7 cases × 3 runs × 2 arms is 42 sessions, so expect it to take a large part of a 5-hour usage window. Use `--case 07-*` or `--runs 1` for a quick check.

Results are written to `evals/results/<timestamp>/aggregate-result.json` (ignored by git).

## Comparing before and after

1. Run the suite on this branch: that is the baseline.
2. Run the same command on the migration branch, which keeps this `evals/` folder unchanged.
3. Compare per case: score, `costUsd`, turns and duration, plus the Δ against the no-plugin arm.

Only trust differences that are larger than the spread between the 3 runs of a case.
