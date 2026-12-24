# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

This is **not an application** — it is a Claude Code **plugin** (`axis-human-ai-toolbox`) packaged as a marketplace source. Most of it is Markdown: skill definitions and templates that Claude Code loads at runtime. The Node code is small: hooks in `hooks/`, helper scripts in `skills/*/scripts/`, and the plugin linter in `scripts/`.

The plugin is consumed by end users via `claude plugin install` and runs inside their Claude Code sessions in arbitrary downstream projects.

## Checks

- `node scripts/lint-plugin.mjs` — structural lint of the plugin (frontmatter, MCP tool names, `${CLAUDE_PLUGIN_ROOT}` paths, manifests, hook commands) plus style warnings. Errors fail CI.
- `node --test "scripts/**/*.test.mjs" "hooks/**/*.test.mjs" "skills/**/*.test.mjs"` — unit tests.
- `.github/workflows/ci.yml` runs both on every PR. `evals/` holds the behavior benchmark (see `evals/README.md`); it spends real quota, so run it only on purpose.

## Architecture

Since 3.0.0 the plugin has one primitive: **skills** (`skills/<name>/SKILL.md`). There are no sub-agents, no fixed JavaScript workflows and no prompt router (`hooks/orchestrate-nudge.js` only adds one line of context to engineering prompts; it routes nothing). The session's own agent picks skills from their `description`, which states when the skill applies; the skill states the goal, why, when it is done, and its hard limits; the model decides how. Long detail lives in `skills/<name>/references/` and is read only when needed.

- `orchestrate` is a short entry point for engineering work: project context (`AGENTS.md`, `WIKI.md`), ticket, branch, then the right skill.
- `quick-task`, `implement`, `refactor` and `bug-fix` keep the team's `/quick-task`-style commands. They describe the expected outcome and point to `plan-expert`, `tests-first`, `implement-task`, `code-review`, `unslop` and `create-draft-pr`; they are not fixed pipelines.
- `unslop` is the last edit of every code-producing flow, after `code-review` and before the PR. A new flow that commits or opens a PR must call it too; the linter warns when a skill with `Edit` does not mention it (wiki skills are exempt).
- The agent may launch a dynamic workflow (the `Workflow` tool) when the work splits into independent parts. No workflow script is shipped.
- `report-problem` lets the agent record harness failures (missing file, broken credential, MCP tool failing) in the user's `.claude/toolbox-reports/`.

Safety lives in hooks and checks, not in prompts: `hooks/guard.js` blocks risky actions at runtime, and the linter keeps the plugin itself consistent.

## Manifest files

- `.claude-plugin/plugin.json` — Plugin metadata loaded by `claude plugin install`. The `name` here (`axis-human-ai-toolbox`) is the canonical plugin identifier used in `~/.claude/settings.json` `enabledPlugins` and in `claude plugins update`.
- `.claude-plugin/marketplace.json` — Marketplace registry entry. The `source.repo` points to where Claude Code fetches the plugin from when installed via the GitHub source.

If you rename the plugin, both files plus `README.md` and `install.sh` must be updated together.

## Installation hooks

`install.sh` installs the plugin via `claude plugin install` (and, for OpenCode, links the skills). The plugin bundles hooks in `hooks/hooks.json`:

- `PreToolUse` → `hooks/guard.js` stops the call with a reason for the agent. Denied outright: commits or pushes to main/master, writes to `.env` files, keys and credentials, `rm -r` outside the project. Put to the user as an approval prompt (`permissionDecision: ask`): merging a PR (`gh pr merge`, a PUT to `…/pulls/<n>/merge` through `gh api`, or a `merge_pull_request` MCP tool) — it goes through once the user approves it, and never in a session with nobody to ask.
- `UserPromptSubmit` → `hooks/orchestrate-nudge.js` adds one line of context pointing engineering prompts (ticket ids, implement/fix/refactor/review…) at the `orchestrate` skill; silent on slash commands and on anything else.
- `UserPromptSubmit` / `SubagentStop` / `Stop` / `SessionEnd` → `hooks/telemetry.js` (token usage per turn, skill, workflow run and subscription; never prompt text, email or name).

Hooks ship with the plugin, so updating the plugin updates them; there is nothing to merge into the user's settings.

## External integrations

Skills reference MCP tools by name in their `allowed-tools:` frontmatter:

- `mcp__plugin_axis-human-ai-toolbox_clickup__*` and `mcp__plugin_axis-human-ai-toolbox_playwright-test__*` — servers declared in this plugin's `.mcp.json`. Claude Code exposes plugin servers under the `mcp__plugin_<plugin>_<server>__` prefix, never as `mcp__<server>__`.
- `mcp__github__*` — the user's own GitHub server, configured on their installation.

A wrong tool name fails silently at runtime in the user's session; the linter rejects any `mcp__` name that is neither a plugin server from `.mcp.json` nor `mcp__github__`, and any tool a bundled server does not expose according to `scripts/mcp-tools.json`. When a server version in `.mcp.json` changes, refresh that file from the tools the server lists in a session (`/mcp`).

## Conventions

- Skills must be **stack-agnostic**: no hardcoded framework names, file paths, package managers, or project-specific tooling. They run in arbitrary downstream codebases and discover the stack at runtime (typically via the `init-project` skill or by reading `AGENTS.md` / `WIKI.md`).
- SKILL.md shape: frontmatter `name` (= folder), `description` starting with "Use when …", `allowed-tools`, `effort: low | medium | high`; body sections `## Goal`, `## Why this way`, `## Done when`, `## Limits` (each limit with its reason), `## Resources`. No role phrasing ("You are…"), no uppercase boosters outside `## Limits`, no `model:` pin. Over ~300 lines, move detail to `references/`.
- Developer-only skills (e.g. `vertical-slice`) set `disable-model-invocation: true`, so only a typed `/command` runs them, and no other skill points to them.
- A skill that needs deterministic logic (statistics, structure checks) may ship helper scripts in `skills/<name>/scripts/` with `*.test.mjs` tests. They use only Node built-in modules, and SKILL.md calls them through `${CLAUDE_PLUGIN_ROOT}`.
- User-facing changes go in `CHANGELOG.md`, with the version bumped in both manifests.

## Templates

`templates/` holds Markdown scaffolds emitted by skills into the user's project — `issue_template.md`, `pull_request_template.md`, and the `wiki/` starter set. Edits here directly change what end users get in their repos; treat them as user-facing output, not internal code.
