# Dev Workflow — Claude Code Plugin

A Claude Code plugin made of skills for software teams. Covers end-to-end task delivery (plan → test → implement → review → clean up → PR), bug fixing, accessibility auditing, code review, project initialization, design system documentation, browser end-to-end tests, and feature planning and QA test case design backed by ClickUp.

---

## How it fits together

Since 3.0.0 the plugin has one primitive: **skills**. There are no sub-agents, no
workflow scripts and no prompt router (one hook adds a single line of context to
engineering prompts pointing at `orchestrate`, but it routes nothing). The agent of your own Claude Code session
picks a skill from its `description` (which says when the skill applies), and each
skill states its goal, why, when it is done and its hard limits; the model decides
how. Long detail lives in `skills/<name>/references/` and is read only when needed.

- **`orchestrate`** is a short entry point for engineering work: project context
  (`AGENTS.md`, `WIKI.md`), ticket, branch, then the right skill.
- **`/quick-task`, `/implement`, `/refactor`, `/bug-fix`** are skills that keep the
  team's command habits. They describe the expected outcome and point to
  `plan-expert`, `tests-first`, `implement-task`, `code-review`, `unslop` and
  `create-draft-pr`; they are not fixed pipelines.
- **`e2e-tests`** replaces the three Playwright agents (planner, generator, healer)
  with one skill: plan scenarios, generate the tests, heal failures.
- **`report-problem`** lets the agent record harness failures (missing file, broken
  credential, MCP tool erroring) in your project's `.claude/toolbox-reports/`.
- **Safety lives in hooks and checks, not in prompts**: a `PreToolUse` guard blocks
  risky actions at runtime, and a linter keeps the plugin itself consistent.
- When work splits into independent parts, the agent may launch a dynamic workflow
  (the `Workflow` tool). No workflow script is shipped.

---

## What's inside

### Skills

Skills are invoked with a `/` command, or picked by the agent on its own from their description. Each skill is independent and can be used on its own.

| Skill | What it does |
| ----- | ------------ |
| **a11y-auditor** | Audits code, components or screenshots for accessibility barriers against WCAG 2.2 (A, AA, AAA). Auto-detects web vs. mobile. |
| **backlog-proposal** | Turns a rough feature idea into a written backlog proposal: problem, evidence, solution, value, scope, estimate, risks. |
| **bug-fix** | Reproduces a broken behavior with a failing test, applies a minimal patch and delivers it as a draft PR. |
| **code-review** | Two-phase review before the PR: spec compliance, type safety and security, then a SOLID / KISS / DRY structural audit. |
| **create-draft-pr** | Opens a draft PR filled from the project's own PR template (or the agency default), using only git context. |
| **create-issue** | Triages a reported problem into an actionable ClickUp ticket mirrored as a GitHub issue. |
| **create-task** | Turns raw input (client message, idea, transcript) into a ClickUp task of the right type (`[US]`, `[BUG]`, `[IMP]`, `[TASK]`, `[SPIKE]`). |
| **design-expert** | Scans the project for design information and generates or updates `DESIGN.md`. |
| **design-system-docs** | Audits design system documentation (Markdown or Storybook) and suggests improvements or a plan. |
| **design-system-setup** | End-to-end design system setup: `design-expert`, then `design-system-docs`, then a plan. |
| **e2e-tests** | Plans scenarios by exploring the live app, generates Playwright tests in a real browser and heals failing ones. |
| **feature-discovery** | Turns a vague feature idea into a precise, testable specification (and optionally a ClickUp ticket). |
| **generate-readme** | Generates a project `README.md` in the Axis/TOTS standard format from the codebase. |
| **implement** | Task already has a plan or spec: straight to tests, code, one final review, cleanup and a draft PR (`/implement`). |
| **implement-task** | Turns a well-scoped task (ticket ID or description) into working code on a branch with a draft PR. |
| **init-project** | Scans the codebase and generates an `AGENTS.md` with stack, structure and dev commands. Run this first on a new project. |
| **lessons-learned-check** | Searches the *Lecciones aprendidas* ClickUp list for similar past features and scores them. |
| **orchestrate** | Entry point for engineering work: project context, ticket, branch, then the right skill. |
| **plan-expert** | Breaks a ticket or description into ordered, implementation-ready subtasks. |
| **quick-task** | Well-defined task, no scope ambiguity: plan, tests, implementation, review, cleanup and draft PR (`/quick-task`). |
| **refactor** | Improves structure without changing behavior and delivers a reviewed draft PR (`/refactor`). |
| **report-problem** | Records a silent harness failure (missing file, broken credential, failing MCP tool) for the toolbox team. |
| **test-case-generation** | Generates a ClickUp Test Plan and Test Cases for one task, using its user story as context. |
| **tests-first** | Writes failing tests that pin the expected behavior before new behavior or a fix is implemented. |
| **unslop** | Last edit of every code-producing flow: trims needless comments, redundant tests and wordy docs from the change without altering behavior. |
| **vertical-slice** | **Developer-only.** Splits one complete ClickUp user story into thin, independently deployable vertical slices. |
| **wiki-connect** | Clones a wiki that already exists in a remote Git repository so it can be queried and synced. |
| **wiki-forge** | Converts documents (transcripts, reports, PDFs, notes) into interlinked wiki pages. |
| **wiki-init** | Creates a new wiki from scratch: structure, conventions, sync config, first ingest. |
| **wiki-query** | Answers questions from the project's wiki. |
| **wiki-sync** | Brings the wiki up to date with commits on its source repositories. |

### Hooks

Declared in `hooks/hooks.json`; they ship with the plugin, so updating the plugin updates them.

- **`PreToolUse` guard** (`hooks/guard.js`) stops the action and returns the reason to the agent. It denies commits or pushes to `main`/`master`, writes to `.env` files, keys and credentials, and `rm -r` outside the project. Merging a PR (`gh pr merge`, a PUT to `…/pulls/<n>/merge` through `gh api`, or a `merge_pull_request` MCP tool) is not denied but put to you for approval: the merge needs a human OK, so it proceeds when you give it and stops when nobody is there to. It looks through `sudo`/`env`/`nohup` prefixes, `cp`/`mv`/`install`/`ln` into secret files, and a `git switch main` earlier in the same command. The denied ones are hard to undo or leak secrets, so they are blocked at runtime rather than asked nicely in a prompt; a merge is yours to decide, so it is asked rather than blocked. Known limits: it does not unwrap `bash -c "…"` or subshells, wrapper flags that take a value (`sudo -u root …`), `git -C <dir>` (it checks the branch of the working directory), or deletes whose real command is not the first word (`find … -delete`, `… | xargs rm -rf`), and any `rm -r` on `~` or `$HOME` is denied, even inside a project under home.
- **Orchestrate nudge** (`hooks/orchestrate-nudge.js`, on `UserPromptSubmit`) adds one line of context to prompts that look like engineering work (a ClickUp ticket id or URL, or verbs such as implement, fix, refactor, review, test, in English or Spanish), asking the agent to start with the `orchestrate` skill. It never blocks a prompt and stores nothing. It stays silent on slash commands, on prompts that name a toolbox skill (its full id, or `<name> skill` / `skill <name>` / `skill de <name>`) and on prompts that open with a question word (`when` / `cuándo` only when the prompt ends in `?`).
- **Telemetry** (`hooks/telemetry.js`, on `UserPromptSubmit`, `SubagentStop`, `Stop`, `SessionEnd`) reports what each turn cost. See [Usage telemetry](#usage-telemetry).

### Checks

- `node scripts/lint-plugin.mjs` — structural lint (frontmatter, MCP tool names, `${CLAUDE_PLUGIN_ROOT}` paths, manifests, hook commands) plus style warnings. Errors fail CI.
- `node --test "scripts/**/*.test.mjs" "hooks/**/*.test.mjs" "skills/**/*.test.mjs"` — unit tests.
- `.github/workflows/ci.yml` runs both on every PR and push.
- `evals/` is a behavior benchmark for `claude plugin eval`; it spends real quota, so run it only on purpose. See [evals/README.md](evals/README.md).

---

## Requirements

- [Claude Code](https://claude.ai/code) CLI installed
- A ClickUp account with API access (for skills that create/read tickets)
- A GitHub personal access token (for the GitHub MCP server)
- Optional: the `Workflow` tool (dynamic workflows). Without it the agent works sequentially.

---

## Installation

### Option 1 — One-line install (recommended)

Run this from your terminal — no cloning or manual steps required:

```bash
curl -fsSL https://raw.githubusercontent.com/Axis-Human/dev-workflow-plugin/main/install.sh | bash
```

This installs the plugin and configures the required hooks in `~/.claude/settings.json` automatically.

---

### Option 2 — Install directly via Claude Code (no cloning required)

Point Claude Code to the GitHub repository URL and it will install the plugin automatically:

```bash
claude
```

```bash
/plugin marketplace add axis-human/dev-workflow-plugin
```

Claude Code fetches the plugin from GitHub and keeps it available. To update to the latest version at any time:

```bash
claude plugins update axis-human-ai-toolbox
```

---

### Option 3 — Clone and install locally

Use this option if you want to modify skills or develop your own on top of this plugin.

**1. Clone the repository**

Pick a permanent location on your machine — this folder needs to stay there as long as you want the plugin active.

```bash
git clone https://github.com/Axis-Human/dev-workflow-plugin ~/tools/axis-human-ai-toolbox
```

**2. Register the plugin with Claude Code**

```bash
claude /plugin marketplace add ~/tools/axis-human-ai-toolbox
claude plugins enable axis-human-ai-toolbox
```

Or open `~/.claude/settings.json` and add it manually:

```json
{
  "enabledPlugins": {
    "axis-human-ai-toolbox": true
  }
}
```

**3. Keep it up to date**

Since the plugin runs from your local clone, updating is a regular `git pull`:

```bash
cd ~/tools/axis-human-ai-toolbox && git pull
```

---

### Verify the setup

Open Claude Code in any project and run:

```
/init-project
```

If the skill runs and produces an `AGENTS.md` file, the plugin is working.

---

## Usage

All skills accept optional arguments. Run without arguments and the skill will ask for what it needs. You can also just describe the work in natural language and the agent picks the skill.

```bash
# Scan the project and generate AGENTS.md
/init-project

# Engineering work: well-defined task, plan exists, restructure, broken behavior
/quick-task --ticket-id abc123xyz
/implement
/refactor
/bug-fix

# Review only files changed against main
/code-review --base-branch main

# Trim needless comments, redundant tests and wordy docs from the branch
/unslop

# Audit for WCAG AA compliance (default) or AAA
/a11y-auditor
/a11y-auditor --level AAA

# Plan from a ClickUp ticket or from a description
/plan-expert --ticket-id abc123xyz
/plan-expert --description "Build a user authentication flow with email and OAuth"

# Document the project's design system, audit its docs, or do both end to end
/design-expert
/design-system-docs
/design-system-setup

# Create a draft PR from the current branch diff, optionally against another base
/create-draft-pr
/create-draft-pr --base develop

# Implement a task from a ClickUp ticket or a description and open a PR
/implement-task --ticket-id abc123xyz
/implement-task --description "Add email validation to the signup form"

# Analyse an idea before it enters the backlog
/backlog-proposal --input "Applicants abandon the form at the attachments step"

# Slice a complete user story into vertical slices (developers only)
/vertical-slice --ticket-id abc123xyz --dry-run

# Generate a Test Plan and Test Cases for a task
/test-case-generation --ticket-id https://app.clickup.com/t/abc123xyz --dry-run
```

### Browser end-to-end tests

`e2e-tests` plans, generates and heals Playwright tests for a live web app in one skill.

**Prerequisites**

- Playwright installed in the target project (`npm install -D @playwright/test && npx playwright install`).
- The `playwright-test` MCP server (declared in `.mcp.json`). It launches via `npx playwright run-test-mcp-server` and works on macOS, Linux, and Windows out of the box.
  > **Windows note:** if `npx` isn't resolved when the server spawns, wrap it through `cmd`:
  >
  > ```json
  > "playwright-test": { "command": "cmd", "args": ["/c", "npx", "playwright", "run-test-mcp-server"] }
  > ```
- A running instance of the app under test.

```
/e2e-tests http://localhost:3000
```

---

## Project structure

```
dev-workflow-plugin/
├── .claude-plugin/
│   ├── plugin.json              # Plugin metadata (name, version)
│   └── marketplace.json         # Marketplace registry entry
├── .github/workflows/ci.yml     # Lint + unit tests on every PR
├── .mcp.json                    # Plugin MCP servers (clickup, playwright-test)
├── CHANGELOG.md
├── CLAUDE.md                    # Guidance for working on this repo
├── hooks/
│   ├── hooks.json               # Hook wiring
│   ├── guard.js                 # PreToolUse guard
│   ├── telemetry.js             # Usage telemetry collector
│   └── *.test.mjs, fixtures/    # Hook tests
├── scripts/
│   └── lint-plugin.mjs          # Plugin linter (+ test)
├── skills/
│   └── <name>/
│       ├── SKILL.md             # One folder per skill (see What's inside)
│       ├── references/          # Long detail, read only when needed
│       └── scripts/             # Optional deterministic helpers (+ tests)
├── templates/                   # Scaffolds skills emit into your project
│   ├── clickup/
│   └── ...                      # issue / PR templates, wiki starter set
├── evals/                       # Behavior benchmark (see evals/README.md)
├── install.sh                   # Installer for Claude Code and OpenCode
└── LICENSE
```

---

## Adding a new skill

1. Create `skills/my-skill/SKILL.md`:

   ```markdown
   ---
   name: my-skill
   description: Use when <the situation that should trigger this skill>. <One line on what it does.>
   argument-hint: [--option <value>]
   allowed-tools: Read Grep Glob Bash AskUserQuestion
   effort: low|medium|high
   ---

   # my-skill

   ## Goal
   ## Why this way
   ## Done when
   ## Limits
   ## Resources
   ```

   - `name` equals the folder name; `description` starts with "Use when …" and states when the skill applies.
   - `## Limits`: each limit with its reason. No role phrasing ("You are…"), no uppercase boosters outside `## Limits`, no `model:` pin.
   - Over ~300 lines, move detail to `references/`. Deterministic logic goes in `scripts/` (Node built-ins only) with a `*.test.mjs`.
   - MCP tools in `allowed-tools` use the runtime prefix `mcp__plugin_axis-human-ai-toolbox_<server>__`; GitHub tools use `mcp__github__`.
   - Skills are stack-agnostic: discover the stack at runtime, never hardcode it.

2. Run `node scripts/lint-plugin.mjs`.
3. The skill is available as `/my-skill` in any project where the plugin is enabled.

---

## Usage telemetry

The plugin can report what each turn actually cost — tokens, model, wall time,
which skills ran, and against which ClickUp ticket — to the AH Dashboard, so
the numbers can be optimised instead of guessed at.

**There is nothing to set up.** Install the plugin and it works — no token to
paste, no variable to export, no file to edit.

### How a machine gets permission

This repo is public, so it carries no secret: a credential in a public repo is
not a credential. Instead each machine generates its own the first time it runs
— 32 random bytes in `~/.claude/ai-usage/device.json`, mode 0600 — and presents
it on every request.

Generating one is not the same as being allowed to use it:

1. The machine reports for the first time and is parked as **pending**. Nothing
   it sends is stored.
2. It shows up under **Uso de IA** in the dashboard, labelled with its GitHub
   login and hostname, with a badge on the nav item so the queue is visible.
3. Someone approves it once. From then on its records land — **including
   everything it reported while waiting**, which the collector kept in its
   spool.

Blocking a machine there stops it for good: it is told 403, writes a local
marker and stops collecting altogether rather than retrying forever.

Optionally pin a ticket by hand when the branch does not carry one:

```sh
export AI_TELEMETRY_TICKET='86abc9xyz'
```

### What is collected

| Field                                                  | Source                                                                  |
| ------------------------------------------------------ | ----------------------------------------------------------------------- |
| Tokens (in, out, cache read, cache creation, thinking) | The session transcript's `usage` block                                  |
| Model, and every model a turn touched                  | Same                                                                    |
| Wall time, tool call count                             | Hook timestamps, `tool_use` blocks                                      |
| Skills invoked (`skill`)                               | `Skill` tool calls                                                      |
| Dynamic workflow runs (`workflow_run`)                 | `Workflow` tool calls: name and script path; the call's args are never read |
| Organization id, billing type, seat tier               | `~/.claude.json` account block (`organization_uuid`, `billing_type`, `seat_tier`); never the email, name or account id |
| Sub-agent name and its own token usage                 | `SubagentStop` + that agent's transcript, when the session launches agents |
| Cost in USD, lines added/removed                       | Claude Code's own `cost-state` at session end                           |
| GitHub account of the machine                          | `gh auth status`, cached for a day                                      |
| ClickUp ticket                                         | Branch name, or an id named in the prompt, or `AI_TELEMETRY_TICKET`     |
| Prompt length and SHA-256                              | The prompt — **the text itself is never collected**                     |

Records carry `schema_version` 2; older records have none and read as version 1. The bump only adds fields, so old readers keep working.

Prompt text is deliberately excluded. The dashboard is readable without a login,
and a prompt can carry client data, credentials or proprietary code. Length and
hash answer "which turn was expensive" and "is this the same prompt again"
without holding content.

Work with no detectable ticket is still recorded, with a null ticket. Filtering
it out would make untracked spend — usually the largest slice — invisible.

### How it behaves when things break

- **Endpoint down, or machine not approved yet**: records spool to
  `~/.claude/ai-usage/` and the next flush retries them, oldest first. The turn
  never waits on the network — the POST happens in a detached child.
- **Never blocks a session**: every path exits 0. Errors go to
  `~/.claude/ai-usage/collector.log`, never to stdout, because on
  `UserPromptSubmit` stdout is injected into the model's context.
- **Server gone for a long time**: the spool stops growing past 5 MB rather than
  filling the disk.
- **Retries do not double-count**: the dashboard upserts on `(session_id, prompt_id)` for turns and on `agent_id` for sub-agent runs.

### Reading the numbers

The dashboard serves the report at `/ai-usage/<AI_USAGE_REPORT_TOKEN>` — no
login, so the link can be shared, but unguessable and `noindex`. That token only
reads: writing is gated by per-machine approval, so sharing the report can never
hand out permission to write to it.

## MCP servers

| Server            | Type  | Purpose                                                                                             |
| ----------------- | ----- | --------------------------------------------------------------------------------------------------- |
| `clickup`         | HTTP  | ClickUp task management — read tickets, create tasks and subtasks (declared in `.mcp.json`)         |
| `playwright-test` | stdio | Browser automation for `e2e-tests` — explore apps, generate and run `.spec.ts` tests (declared in `.mcp.json`) |
| `github`          | HTTP  | GitHub operations. Not bundled: configure it on your own Claude Code installation                    |

Plugin servers reach skills under the `mcp__plugin_axis-human-ai-toolbox_<server>__` prefix. Tokens are read from environment variables — never committed to the repo.
