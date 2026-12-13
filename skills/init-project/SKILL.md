---
name: init-project
description: Use when starting work on a new or unfamiliar codebase, or when AGENTS.md is missing. Scans the project, detects its full tech stack and generates AGENTS.md with structured context for future agents.
allowed-tools: Glob Read Grep Write Bash
effort: medium
---

# init-project

## Goal

Detect the project's real tech stack and write `AGENTS.md` at the project root, so later agents (and skills that read it, such as `a11y-auditor` and `design-expert`) can work in this codebase without re-discovering it.

## Why this way

Other skills treat `AGENTS.md` as the source of truth for the stack, so a wrong entry propagates. Versions come from dependency files, not memory, and uncertain items are left out rather than guessed. Some stacks mislead: in Laravel, Tailwind is often a leftover starter-kit dependency while the real styling is plain CSS, and the database engine lives in `.env`, not `composer.json`. Report what the code uses, not what a manifest declares.

## Done when

- Stack indicators were checked with Glob and Read (languages, frameworks, databases and ORMs, styling, build tools, testing, infrastructure, monorepo setup, package manager, environment files), and key files were read in full: `package.json`, `tsconfig.json`, the Prisma or Drizzle config if present, the first 80 lines of `README.md`, and `.env.example` (keys only).
- The project was classified as one or more of `web-app`, `api`, `fullstack` (server-rendered apps included), `cli`, `library`, `mobile`, `monorepo`, `infrastructure`.
- `AGENTS.md` follows the template with actual versions, the development commands that genuinely work in this project (containerized form first when a Dockerfile or compose file exists), and environment variable keys without values.
- The generated content passed `check-agents-md.mjs` before `AGENTS.md` was written (sections, no leftover template comments, no environment values); every difference it listed was fixed.
- The final message states the stack detected, where the file was written, and any gap or ambiguity that could not be resolved automatically.

## Limits

- Do not write environment variable values; `AGENTS.md` is committed and read by many tools, so secrets would leak.
- Do not state unverified versions or tools; downstream skills would trust them.

## Resources

- `references/stack-indicators.md`: read when scanning; files and dependencies that reveal each part of the stack, including PHP/Laravel specifics (Composer platform checks, PHPUnit suites, Eloquent and `.env` database engine).
- `references/agents-md-template.md`: read when writing the file; the AGENTS.md structure.
- `scripts/check-agents-md.mjs` (tests in `scripts/check-agents-md.test.mjs`): checks the structure of the AGENTS.md against the template, run as `node "${CLAUDE_PLUGIN_ROOT}/skills/init-project/scripts/check-agents-md.mjs" --template "${CLAUDE_PLUGIN_ROOT}/skills/init-project/references/agents-md-template.md" - <<'DOC' ... DOC`; it prints `PASS` or one line per difference.
