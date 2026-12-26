---
name: quick-task
description: Use when a well-defined task with no scope ambiguity (often a ClickUp ticket ID) should go all the way to a draft PR. Keeps the /quick-task habit: plan, tests, implementation, one final review, draft PR.
argument-hint: [--ticket-id <id>] [--description "<text>"]
allowed-tools: Skill Read Grep Glob Write Edit Bash AskUserQuestion mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task
effort: high
---

# quick-task

## Goal

Take a clearly scoped task from ticket or description to a draft PR that carries a plan, tests that pin the behavior, the implementation and a clean review, so the client gets a reviewable change in one pass.

## Why this way

The old fixed pipeline guaranteed these outcomes in order; the order still makes sense for a defined task: a plan fixes the scope, tests fix the behavior, code satisfies both, and one review at the end checks the whole. The agent decides how to reach each outcome and may skip one that adds nothing (for example, no plan for a one-subtask change).

## How to get there

Start from the orchestrate skill's setup (project context, ticket, branch) if it has not run. Then use:
- plan-expert for a short ordered plan, when the task has more than one step or the scope is not already written down;
- tests-first to pin the behavior before the code, when the project has a test suite;
- implement-task for the code, verification and commits;
- code-review once, on the finished work, fixing blocking findings;
- unslop as the last edit, once those fixes are in;
- create-draft-pr for the pull request.

## Done when

- A plan exists (or the task was a single step), tests cover the new behavior and pass, and lint/type/test checks are green.
- The final code-review has no blocking findings.
- The unslop skill ran as the last edit, and the checks still pass after it.
- A draft PR is open and its URL reported.

## Limits

- Never push to the default branch: the client reviews every change in a PR.
- Never expand beyond the task: scope creep makes the PR unreviewable.
- Never merge or approve: that belongs to the human reviewer.

## Resources

- Skills: orchestrate, plan-expert, tests-first, implement-task, code-review, unslop, create-draft-pr, report-problem.
