---
name: refactor
description: Use when code structure should improve (rename, extract, reorganize) without changing behavior, and the result should arrive as a reviewed draft PR. Keeps the /refactor habit.
argument-hint: [--ticket-id <id>] [--description "<text>"]
allowed-tools: Skill Read Grep Glob Write Edit Bash AskUserQuestion mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task
effort: high
---

# refactor

## Goal

Improve the structure of existing code while behavior stays exactly the same, proven by the existing tests, and deliver it as a draft PR whose diff reviewers can check for equivalence.

## Why this way

A refactor that changes behavior is a feature or a bug in disguise, and reviewers cannot tell. The old pipeline planned first, implemented under a "behavior must not change" rule, and had the reviewer verify preservation; those outcomes still hold, without a fixed order.

## How to get there

- plan-expert for ordered, small steps when the refactor touches many places.
- tests-first only to add characterization tests where the current behavior is not covered, before restructuring. They must pass on the untouched code.
- implement-task for the edits, running the suite after each meaningful step.
- code-review once at the end, checking explicitly that behavior is preserved (same public signatures, outputs and side effects, or all callers updated).
- unslop as the last edit, once the review's fixes are in.
- create-draft-pr, stating in the description that no behavior changes.

## Done when

- The existing tests pass unchanged (plus any characterization tests added), and lint/type checks are green.
- No public contract changed, or every consumer of a changed signature was updated in the same PR.
- The unslop skill ran as the last edit, and the checks still pass after it.
- The final review has no blocking findings and a draft PR is open.

## Limits

- Never mix behavior changes or new features into a refactor: it makes equivalence impossible to review. Mention them as follow-ups.
- Never edit existing tests to make them pass: a changed assertion means behavior changed.
- Never push to the default branch: the client reviews every change in a PR.

## Resources

- Skills: plan-expert, tests-first, implement-task, code-review, unslop, create-draft-pr, report-problem.
