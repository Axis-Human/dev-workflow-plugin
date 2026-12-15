# Plugin benchmark

An eval suite for `claude plugin eval`. It measures how the toolbox behaves on the same tasks before and after the harness migration, so the two can be compared on score, cost, turns and time.

## Cases

| Case | What it asks | What today's plugin does |
|---|---|---|
| `01-quick-task` | Add a discount code from a ClickUp ticket | quick-task skill |
| `02-bug-fix` | Fix lowercase discount codes | bug-fix skill |
| `03-refactor` | Move the discount table to its own module | refactor skill |
| `04-implement-plan` | Implement an approved two-step plan | implement skill |
| `05-code-review` | Review uncommitted changes with a planted rounding bug | code-review skill |
| `06-wiki-query` | Answer a question from the project wiki | wiki agent |
| `07-fast-path` | A simple lookup that must not start a workflow or a sub-agent | answered directly |
| `11`–`14` | The same tasks as `01`–`04`, asking for the skill by name (`Usá la skill axis-human-ai-toolbox:quick-task …`) | loads that skill |

Cases `01`–`07` use plain prompts, so they measure what a user gets without knowing the toolbox. Cases `11`–`14` (tag `command`) ask for each skill by name; `skill-used` checks that the Skill tool was used. Up to v2.5.0 these cases named a Workflow pipeline and checked the Workflow tool instead, so compare them across that change by their answers, not by their graders, their scores or their cost — see the Workflow caveat at the end of this paragraph. Up to v2.5.0 the `answers-from-wiki` judge of `06` also failed answers that pointed out the wiki's own contradiction (it calls flooring the discount "in the customer's favor"), so its pass rate there was judge noise; compare `06` across that change by its answers, not its score. `run.sh` still sets `CLAUDE_CODE_WORKFLOWS=1` for headless sessions in general, but a confined eval run does not inherit it any more than it inherits `AI_TELEMETRY_URL`, so the Workflow tool was unavailable in every benchmark run to date. Read cases `11`–`14` by what the runs answered, not by their scores or cost, and do not read any benchmark result as evidence about workflow tooling.

Every case starts from `fixtures/cart-app`, a small Node project with no dependencies, committed on `main` by `fixtures/setup.sh`. ClickUp calls are answered by the mocks in `mocks/clickup/`. Benchmark runs never reach the usage dashboard, because `hooks/telemetry.js` goes inert when Claude Code reports a confined eval run (`CLAUDE_CODE_EVAL_CONFINED`). `run.sh` also exports `AI_TELEMETRY_URL` to an unreachable local address, but that export is a backstop for unconfined runs only: a confined run gets a fresh environment and never sees it. Before that guard existed, every run minted a new device secret in its throwaway HOME and left one nameless machine pending in the dashboard's approval queue. That marker is a Claude Code internal, not a published contract: if the runner ever renames it the collector goes loud again in silence, so re-check it (`env | grep CLAUDE_CODE_EVAL`, from a hook inside a run) whenever the Claude Code version this suite runs on changes.

## Run

```bash
evals/run.sh
```

It runs `claude plugin eval` with the flags this suite needs:

- `--scaffold`: without it no case gets the fixture project.
- `--ablation with-without`: also runs every case without the plugin, so the result shows what the toolbox adds (Δ).
- `--no-publish`: the report stays in the repository and is not published.

Each run is a full Claude session. 7 cases × 3 runs × 2 arms is 42 sessions, so expect it to take a large part of a 5-hour usage window.

## Where results go

- **What a baseline contains:** `aggregate-result.json` and `report.html` embed the full transcripts of every run, including session ids and the absolute paths of the machine that ran it. They are committed on purpose, so a result can be audited and compared later; run the suite from a checkout whose path you are fine publishing.
- **Full run:** `evals/baselines/v<plugin version>/`, committed with the code. It holds `aggregate-result.json` (scores, cost, turns and time per run), `report.html`, and `run-info.json` (plugin version, commit, Claude Code version, dates and exit code). The script refuses to run with uncommitted changes, so the result always matches a commit, and refuses to overwrite an existing version: bump the version in `.claude-plugin/plugin.json` first.
- **Half baseline:** the whole suite rarely fits in one 5-hour usage window, so `evals/run.sh --tag plain` (cases `01`–`07`) and `evals/run.sh --tag command` (cases `11`–`14`) can be run apart, even in different windows. Each goes to `evals/baselines/v<plugin version>/<tag>/` with the same files and the same checks.
- **Pilot:** any other run with `--case`, `--tag` or `--runs` (for example `evals/run.sh --case should-not-orchestrate --runs 1`; `--case` matches the case `name` in `case.yaml`, not its folder) goes to `evals/results/`, which git ignores, so it never replaces a baseline.

An exit code of 1 only means a case scored below 1.0; the result is still stored.

## Comparing versions

1. Run `evals/run.sh` on the current plugin version: that is the baseline.
2. On the migration branch, bump the plugin version, keep this `evals/` folder unchanged, and run it again.
3. Compare `evals/baselines/v*/<tag>/aggregate-result.json` per case (or `v*/aggregate-result.json` when a version was stored as a single run): score, `costUsd`, turns and duration, plus the Δ against the no-plugin arm.

Only trust differences that are larger than the spread between the 3 runs of a case.
