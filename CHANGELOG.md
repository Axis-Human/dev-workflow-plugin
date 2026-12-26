# Changelog

Versions before 3.0.0 are in the git history.

## 3.3.0

### Added

- `unslop` skill: the last edit of a change, after `code-review` and before the PR. It removes comments that repeat the code or justify a decision, merges or drops redundant tests while keeping every behavior covered, and checks changed docs against the code. It only touches what the branch changed and never alters behavior. Run it alone with `/unslop`.
- The linter warns when a skill with the `Edit` tool does not mention `unslop`. Wiki skills are exempt.

### Changed

- `quick-task`, `implement`, `implement-task`, `refactor`, `bug-fix` and `e2e-tests` finish with `unslop`; `orchestrate` runs it for changes made without one of those skills.

## 3.2.0

### Changed

- The `PreToolUse` guard no longer denies PR merges outright: `gh pr merge`, a PUT to `…/pulls/<n>/merge` through `gh api` and a `merge_pull_request` MCP tool now return `ask`, so the merge runs once you approve that call and still stops in a session with nobody to approve it. The other three rules (main/master, secrets, `rm -r` outside the project) stay denied.

## 3.1.0

### Added

- `UserPromptSubmit` hook `hooks/orchestrate-nudge.js`: when a prompt looks like engineering work (a ClickUp ticket id or URL, or verbs such as implement, fix, refactor, review, test, in English or Spanish), it adds one line of context asking the agent to start with the `orchestrate` skill. It never blocks the prompt and stores nothing. It stays silent on slash commands, on prompts that name a toolbox skill (its full id, or `<name> skill` / `skill <name>` / `skill de <name>`) and on prompts that open with a question word (`when` / `cuándo` only when the prompt ends in `?`).

## 3.0.0

### Breaking changes

- Removed `agents/` (all sub-agents, including the Playwright planner, generator and healer), `workflows/` (the fixed JavaScript pipelines) and the `UserPromptSubmit` prompt router with its orchestrator guard. The agent of your own session now picks skills from their `description`.
- Rewrote every skill around goal, why, done-when and limits; long detail moved to `references/`.
- `/quick-task`, `/implement`, `/refactor` and `/bug-fix` are kept, now as skills describing the expected outcome rather than fixed pipelines.
- `e2e-tests` replaces the three Playwright agents.

### Added

- `PreToolUse` guard (`hooks/guard.js`) that blocks commits or pushes to main/master, writes to `.env` files, keys and credentials, `rm -r` outside the project, and PR merges (including a PUT to `…/pulls/<n>/merge` through `gh api`), returning the reason to the agent.
- `scripts/lint-plugin.mjs` and a GitHub Actions CI running the linter and unit tests.
- Skills: `bug-fix`, `tests-first`, `feature-discovery`, `e2e-tests`, `report-problem`, `quick-task`, `implement`, `refactor`.
- Telemetry fields `skill`, `workflow_run`, `organization_uuid`, `billing_type` and `seat_tier`, with `schema_version` 2 (older records read as version 1). Never email or name.
- `evals/` benchmark suite for `claude plugin eval`.

### Fixed

- MCP tool names now use the runtime `mcp__plugin_axis-human-ai-toolbox_<server>__` prefix.
- Removed two nonexistent Playwright tools.

### Upgrading from 2.x

- Run `claude plugin update axis-human-ai-toolbox`.
- Projects may hold a stale `.claude/workflows/` folder with `quick-task.js`, `implement.js`, `refactor.js` and `bug-fix.js` copied by 2.x. It is safe to delete; the `orchestrate` skill offers to.
- OpenCode users can delete the converted 2.x agents that `install.sh` lists in `~/.config/opencode/agents`.
