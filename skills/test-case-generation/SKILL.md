---
name: test-case-generation
description: Use when someone shares a ClickUp task (id or clickup.com/t/… link) and asks for test cases, a test plan or QA coverage ("generar casos de prueba", "crear el test plan", "necesito casos de prueba para esta tarea"). Not for manual cases with no ClickUp source, API/Postman testing, or Playwright automation code.
argument-hint: --ticket-id <id|url> [--us-id <id|url>] [--target <id|url>] [--dry-run]
allowed-tools: Read Bash AskUserQuestion mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_filter_tasks mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_operators mcp__plugin_axis-human-ai-toolbox_clickup__clickup_execute_operator mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_workspace_hierarchy
effort: medium
---

# test-case-generation

## Goal

Turn one ClickUp task into a Test Plan with numbered, reproducible Test Cases that cover every acceptance criterion of that task, and create them in ClickUp only after the user has seen and approved a dry-run.

ClickUp structure written (each a subtask of the one above): `Test Scenario` (root, holds `Source requirement: [<US title>](<url>)` and its slices) > `Test Plan` (the task you were given, one plan per task) > `Test Case` (one `TCNN - <Area> - Verify …` per case).

## Why this way

- Cases trace to evidence (acceptance criteria, described behaviour, attached designs) so QA can trust them; unclear points become open questions in chat, not guessed cases.
- The format is fixed and script-checked, so plans read the same across projects.
- Creating tasks in ClickUp is visible to the whole team and cannot be undone by this skill, so the user approves a complete dry-run first.

## Done when

- `--ticket-id` (or a ClickUp link in the request) was validated with `check-test-cases.mjs --ticket` (`PASS <id>`; a digits-only id fails on purpose because in ClickUp that is a list). No free-text input.
- The task was fetched (`clickup_get_task` with `description, custom_fields, attachments, subtasks`) and its user story identified: the task itself if titled `[US]` or of type "User Story", else the story given by `--us-id` or pasted by the user (asked in plain chat; "no user story" ends the run pointing to `/create-task --type US`).
- The workspace has all three task types `Test Scenario`, `Test Plan`, `Test Case` (checked via `clickup_get_operators` with `model_operators: ["task_type.list"]`, then `clickup_execute_operator`); otherwise the run stopped naming the missing types.
- Every acceptance criterion of the given task maps to at least one TC; negative, boundary and regression cases are added when implied. Criteria that belong only to the story are not tested. Strings, labels, URLs and values are copied exactly.
- The preview follows the fixed English format in `references/format-and-steps.md` and passed `check-test-cases.mjs --start <n>` before being shown.
- The destination was resolved (Test Scenario, existing Test Plan, or list; from `--target` or asked in chat) and the plan named the way the project's existing plans are named.
- A dry-run headed `## Dry-run — nothing has been created` was shown in the message text: inputs, coverage table, ledger of tasks to create, every TC in full, already-covered cases and open questions. With `--dry-run` the run stops here after printing each `clickup_create_task` call.
- The user answered the approval question "Create these <N> tasks in ClickUp?" with an explicit create, and the tasks were created in order (new Scenario, new Plan, each TC) using the JSON from `check-test-cases.mjs --json`; the task type of each created task was verified.
- The final report links the task, user story, plan, the TC range created, cases already covered and criteria coverage (`K/total`).

## Limits

- Test the task you were given; the user story is context only, because TCs for untouched parts would be noise for QA.
- Nothing is created before the dry-run and an explicit yes, since created tasks are visible to the team.
- Only create: never edit or delete existing tasks (an existing Test Scenario is not edited even if its slice list is stale). If a created task has the wrong type, stop, report it with its link and leave the fix to the user.
- If a create call fails, stop and report what exists; a blind retry can duplicate tasks.
- Show the dry-run in your own message text; tool output is not visible to the user.
- Fixed parts (`Verify`, headings, `Source`, `User story`) stay in English; free text inside TCs follows the task's language.

## Resources

- `references/format-and-steps.md`: preview format, destination resolution, plan naming, dry-run and creation details.
- `scripts/check-test-cases.mjs` (tests in `scripts/check-test-cases.test.mjs`), called as `node "${CLAUDE_PLUGIN_ROOT}/skills/test-case-generation/scripts/check-test-cases.mjs"` with `--ticket "<v>"`, `--list "<v>"`, `--start <n> - <<'PREVIEW'` and `--json`.
- Skill `create-task` (to create a missing user story).
