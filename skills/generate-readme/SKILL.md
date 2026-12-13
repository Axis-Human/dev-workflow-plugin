---
name: generate-readme
description: Use when starting a project, or when README.md is missing or outdated, to generate it in the Axis/TOTS standard format. Scans the codebase for stack, purpose and available commands and produces a complete, structured README.
allowed-tools: AskUserQuestion Glob Read Grep Write Bash
effort: medium
---

# generate-readme

## Goal

Write a `README.md` at the project root in the Axis/TOTS standard format, filled with what the codebase actually shows, asking the user only for what cannot be inferred.

## Why this way

A README that lists invented commands or stack components sends new developers down dead ends, so every fact comes from a file that was read. Questions interrupt the user, so they are batched into one call and limited to what no file can answer (names, contacts, where credentials live).

## Done when

- The project was scanned: language and runtime (`package.json`, `composer.json`, `requirements.txt`, `go.mod`, `Cargo.toml`, `pubspec.yaml`), framework, database, package manager (from the lockfile), build tools, container/infra files, CI (`.github/workflows/`), and dev commands from `package.json` scripts, `Makefile` or `composer.json` scripts. Existing `README.md` (first 50 lines) and `.env.example` (keys only) were read.
- One `AskUserQuestion` call (1–4 questions) collected what was missing: project name and clone URL, one-sentence description, where developers get environment values (a password manager or shared location, never the values), and Project Manager and Tech Lead name and email. Stack details were asked only if undetectable.
- `README.md` follows the template, with only detected stack components and only commands that exist. Unavailable data is marked `<!-- TODO: fill in -->`. The logo `<img>` appears only if a logo-named image exists in `public/` or `assets/`.
- The README content passed `check-readme.mjs` before `README.md` was written (sections, nav links, verbatim Contribution and Contact, no leftover placeholders); every difference it listed was fixed.
- If a README with non-placeholder content already existed, the user confirmed before it was overwritten and clearly intentional hand-written sections were preserved.
- The final message states what was auto-detected versus provided, which sections carry TODO placeholders and why, and reminds not to commit sensitive values. It ends there.

## Limits

- Do not include passwords, API keys or tokens, even from `.env`; a README is committed and widely read.
- Do not invent stack components or commands; a wrong command costs a new developer time and trust.
- Do not overwrite an existing meaningful README without confirmation; it may hold hand-written content that cannot be regenerated.

## Resources

- `references/readme-template.md`: read when writing the file; the full template, including the contribution rules and contact blocks that are emitted verbatim.
- `scripts/check-readme.mjs` (tests in `scripts/check-readme.test.mjs`): checks the structure of the README against the template, run as `node "${CLAUDE_PLUGIN_ROOT}/skills/generate-readme/scripts/check-readme.mjs" --template "${CLAUDE_PLUGIN_ROOT}/skills/generate-readme/references/readme-template.md" - <<'DOC' ... DOC`; it prints `PASS` or one line per difference.
