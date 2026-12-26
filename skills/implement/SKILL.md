---
name: implement
description: Use when a task already has a plan or detailed spec and should go straight to tests, code, one final review and a draft PR. Keeps the /implement habit.
argument-hint: [--ticket-id <id>] [--description "<plan or subtasks>"]
allowed-tools: Skill Read Grep Glob Write Edit Bash AskUserQuestion mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task
effort: high
---

# implement

## Goal

Turn an existing plan (ticket subtasks, a spec or pasted subtasks) into tested, reviewed code and a draft PR, without planning again.

## Why this way

The plan is already the agreed scope, so re-planning wastes time and risks drifting from what was approved. The remaining guarantees from the old pipeline still matter: tests before code, one review of the whole result, delivery as a draft PR.

## How to get there

- implement-task executes the plan (for a ticket with subtasks it creates a branch and PR per subtask in order).
- tests-first pins the behavior before each piece of code, when the project has a test suite.
- code-review runs once at the end on the finished work; blocking findings get fixed.
- unslop runs after those fixes, as the last edit on each branch before its PR.
- create-draft-pr opens each PR.

If the plan turns out unusable (missing acceptance criteria, work in layers the repo lacks), say so and use plan-expert to repair it.

## Done when

- Every planned item is implemented or listed as a gap, with tests and checks green.
- The final review has no blocking findings.
- The unslop skill ran as the last edit, and the checks still pass after it.
- Draft PR(s) are open and the URLs reported.

## Limits

- Never change the approved plan's scope without asking: the team agreed to that scope.
- Never push to the default branch: the client reviews every change in a PR.

## Resources

- Skills: implement-task, tests-first, code-review, unslop, create-draft-pr, plan-expert, report-problem.
