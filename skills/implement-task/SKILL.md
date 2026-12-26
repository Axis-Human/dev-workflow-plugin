---
name: implement-task
description: Use when a well-scoped task (a ClickUp ticket ID, a ticket with subtasks, or a plain description) has to become working code on a branch with a draft PR. Reads the project's conventions, writes the code, verifies it and opens the PR.
argument-hint: [--ticket-id <id>] [--description "<text>"]
allowed-tools: Glob Read Grep Write Edit Bash AskUserQuestion Skill mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task mcp__github__create_pull_request TaskCreate TaskUpdate
effort: high
---

# implement-task

## Goal

Turn a task into production-quality code that matches the project's existing conventions, verified, committed on a feature branch and delivered as a draft PR, so the reviewer receives a change they can read and trust without extra context.

## Why this way

- Code written without reading the area around it breaks conventions and fails review, so read the affected files and the project's own rules (`AGENTS.md`, `DESIGN.md`, `WIKI.md` or the wiki-query skill) before editing. These files are the authority on stack, commands and style; if they are absent, infer conventions from neighbouring code.
- Requirements that are guessed produce rework. If the task stays ambiguous after reading the ticket and the code, ask one focused question instead of assuming.
- The scope is the task. Extra refactors and "while I'm here" edits grow the diff the client has to review and hide the real change.
- UI changes follow `DESIGN.md` (tokens, variants) without ad-hoc styling.

## Input handling

- **Ticket ID**: fetch it with the ClickUp get_task tool. Read name, description, status and subtasks. A ticket description may follow the 8-section plan-expert template (Context, What to implement, Where, Acceptance criteria, Out of scope, Depends on, Technical notes, Definition of done); use those sections as the spec when present. If the ticket cannot be fetched, say so and stop.
- **Ticket with subtasks**: it is a container. Implement the subtasks in ClickUp order, one branch and one PR per subtask, as described in `references/multi-subtask.md`.
- **Description only**: use the plan-expert skill to break it into subtasks and get the plan confirmed first, then implement.
- **Nothing given**: ask the user for a ticket ID or a description.

If a test suite exists and the change adds behavior, use the tests-first skill so the expected behavior is pinned by failing tests before the code exists.

## Working notes

- Branch name: type prefix (`feat/`, `fix/`, `refactor/`, `docs/`, `chore/`), then `CU-<id>-` when there is a ticket, then a lowercase hyphenated slug of at most 40 characters. Branch from the base branch (`main`, `master`, `develop`; infer from the remote). If the branch exists locally, switch to it.
- Show a file-level plan (files to create, modify, delete; commands to run; verification commands; out-of-scope items from the ticket) and get the user's go-ahead before writing code, unless the caller already confirmed a plan or the run is unattended.
- Reuse existing utilities, components and patterns; match adjacent files in naming, import order and export style. Re-read a file right before editing it and make the smallest change that satisfies the task.
- Run the commands documented in `AGENTS.md` (lint, type check, tests for the affected files). When a command fails, fix the root cause.
- If the task turns out much larger than the ticket suggests, stop and tell the user what you found, then ask whether to proceed, split or reduce scope.
- Run the code-review skill once on the finished work, scoped to the branch diff, and apply its blocking findings. When the change touches UI, also run the a11y-auditor skill and fix WCAG A and AA violations.
- Run the unslop skill once those fixes are in, as the last edit before the commit and the PR.
- Stage the task's files by name. Commit with a Conventional Commits message (`<type>(<scope>): <imperative summary>`, bullet body, `Refs: <ticket or n/a>`). If a pre-commit hook rejects the commit, fix what it reports and commit again.
- Open the PR with the create-draft-pr skill using `--auto`, `--ticket-id` and an explicit `--base`.

## Done when

- Every acceptance criterion of the task is met, or the gap is listed in the report.
- Lint, type check and the tests for the affected files pass.
- The code-review skill reports no blocking errors on the final diff.
- The unslop skill ran as the last edit, and the checks still pass after it.
- The work is committed on a feature branch and a draft PR is open against the right base.
- The report lists what was implemented, each acceptance criterion as met, partial or not met, and follow-ups:

```
## Task Implementation Complete
**Task:** <name>   **Branch:** <branch>   **PR:** <url>
### What was implemented
### Acceptance criteria
### Known gaps or follow-up
```

## Limits

- Never push to or commit on the default branch: the client reviews every change through a PR.
- Never edit files outside the agreed plan without re-confirming: scope creep is what makes a PR unreviewable.
- Never disable or skip lint, type checks or tests to get green: a forced pass hides the defect the check was catching.
- Never commit secrets, `.env` files or generated build artifacts: they leak and pollute history.
- Never use `git add .` or `git commit --no-verify`: unrelated files slip in and hooks exist for a reason.
- Never merge or approve a PR: that belongs to the human reviewer.

## Resources

- `references/multi-subtask.md`: branch chain, PR order and report for tickets with subtasks.
- Skills: plan-expert, tests-first, code-review, a11y-auditor, unslop, create-draft-pr, wiki-query, report-problem (when a tool or file the work depends on fails).
