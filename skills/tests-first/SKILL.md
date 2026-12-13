---
name: tests-first
description: Use when new behavior or a bug fix is about to be implemented in a project that has a test suite, and failing tests should pin the expected behavior before the code is written. Also use to decide when test-first is not worth it.
argument-hint: [--ticket-id <id>] [--description "<behavior to test>"]
allowed-tools: Read Grep Glob Write Bash AskUserQuestion mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task_comment TaskCreate TaskUpdate
effort: medium
---

# tests-first

## Goal

Before production code exists, leave failing tests that define the expected behavior at a depth that matches the size of the change, so the implementation has a clear target and the reviewer sees what "done" means.

## Why this way

- A test written first fails for the right reason, which proves it can detect the behavior; a test written after the code often only mirrors it.
- Depth proportional to size keeps the cost sensible: a helper does not need a full matrix, a new user flow does.
- Matching the project's existing test style keeps the suite coherent; a convention imported from another stack becomes noise.

## When it pays off

Write tests first for new logic, new endpoints or components, bug fixes (the reproducing test) and behavior changes. Skip them, and say why, for config or environment changes without logic, schema-only migrations, documentation, dependency bumps and formatting. If the project has no test suite, tell the user and skip rather than creating a framework: look for `test/`, `tests/`, `__tests__`, `spec/`, `*_test.go`, `*.spec.*`, `*.test.*`, runner configs (`jest`, `vitest`, `pytest`, `phpunit`, ...), a declared framework in `AGENTS.md` or a `test` script.

## How to get there

1. Read the plan or ticket: scope and acceptance criteria per subtask. Read one or two existing test files, base classes and fixtures, and copy their naming and structure (Arrange / Act / Assert; unit tests use in-memory or test doubles, never a production database).
2. Size the change and pick depth:
   - Small (1-2 functions, isolated, no new public API): happy path, one test per changed function; edge cases only if in the acceptance criteria.
   - Medium (new endpoint or component, up to ~5 files): happy path plus the 1-2 likeliest failures per function, an integration test per new or changed endpoint, and the boundaries the spec names.
   - Large (new feature slice, several layers, new data model or flow): the full matrix below plus an integration test of the critical user flow.
3. What to cover when depth allows:
   - Backend: happy path, not found, unauthorized, invalid input; validators (missing field, bad format, boundaries); endpoints (200/201, 400, 401/403, 404).
   - Frontend: renders with required props, loading, error and empty states, interactions (click, submit, change), forms (valid submit, validation errors, disabled while loading), correct API call and mapping, network failure handled.
   - Full stack: both, plus one flow test when there is a critical path.
4. Run the project's test command on the new files and check that every test fails, and fails because the behavior is missing (not because of a typo or import error). A test that passes before implementation is not testing the new behavior: fix it.
5. When a ticket is involved, post one comment per subtask on it listing the tests and files, marked as red phase (for example "Tests written - red phase" with the test names and paths); skip it if an identical comment already exists. When tests are not applicable, comment the reason.

## Done when

- New tests exist, follow the project's conventions and fail for the expected reason, or the skip reason is stated.
- The test files are the only files changed in this step.

## Limits

- Never write production code in this step: tests that pass because the code was written alongside prove nothing.
- Never assume a test framework: read the project's tests and `AGENTS.md` first, because the wrong runner means tests nobody can run.
- Never leave a new test passing before implementation: it does not pin the new behavior.

## Resources

- Skills: implement-task and bug-fix (callers), plan-expert (source of acceptance criteria), code-review (checks test quality at the end), report-problem.
