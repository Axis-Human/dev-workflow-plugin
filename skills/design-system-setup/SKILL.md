---
name: design-system-setup
description: Use when starting or improving the design system of a project end to end. Documents design tokens with design-expert, audits or plans component documentation with design-system-docs, then turns the result into a task plan (ClickUp parent ticket with subtasks, or local tasks) with plan-expert.
allowed-tools: Glob Read Grep Write Bash AskUserQuestion mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_workspace_hierarchy mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task TaskCreate TaskUpdate
effort: high
---

# design-system-setup

## Goal

Professionalize the project's design system in one run: a current `DESIGN.md`, an audit or plan for component documentation that fits the stack, and an execution plan the team can pick up.

## Why this way

The three stages feed each other: `DESIGN.md` gives the documentation plan its tokens, and the documentation output is the raw material for the task plan. Running them in sequence in one context keeps that output available without re-reading. The user decides only how to track the work; everything else follows from the previous stage, so there are no continue-or-stop questions between stages.

## Done when

- **Documentation:** `DESIGN.md` was written or updated by running the `design-expert` skill in full (its scan is never shortcut).
- **Audit or plan:** the `design-system-docs` skill ran in full and its output was shown to the user. For stacks Storybook does not support (Blade, Livewire, Twig, ERB), that output is an app-served gallery plan.
- **Tracking:** the user chose a tracking mode (ClickUp, local files, or skip) and:
  - ClickUp: the workspace and destination list were confirmed with the user, a parent ticket was created (title "Improve Storybook implementation" when a Storybook audit ran, "Set up design system documentation" otherwise, naming the tool chosen for the stack), and `plan-expert` created the subtasks from the Phase 2 output after its own confirmation step.
  - Local files: `plan-expert` created local tasks from the Phase 2 output after its own confirmation step.
  - Skip: no tracking was created.
- The closing summary reports what happened in each stage (DESIGN.md written or updated; audit issue counts or plan phases; parent ticket URL and subtask count, local task count, or skipped) and ends there, with no follow-up offers.

## How to approach it

Run the three skills inside this context; their instructions are already available, so execute them directly instead of spawning sub-agents. Pass the full documentation output to `plan-expert` as its `--description`, plus `--ticket-id <parent ticket>` in the ClickUp case.

For ClickUp, ask for the workspace name or ID as free text, resolve it with `clickup_get_workspace_hierarchy`, and offer at most 6 lists (plus "Other (type list ID)") for the parent ticket. If the workspace does not match, confirm it with the user before continuing. Summarize the audit findings (Storybook case) or the current documentation state plus the phase overview (plan case) in the ticket description.

## Limits

- Do not change UI component code; that belongs to implementation work. This skill documents and plans.
- Do not assume design intent without scanning source files; unscanned assumptions end up in `DESIGN.md` as facts.
- Do not skip the confirmation step inside `plan-expert`; it owns approval of the subtask list, and creating tickets the user has not seen is hard to undo.
- Do not create the ClickUp ticket before the workspace and list are confirmed; a ticket in the wrong list pollutes someone else's backlog.

## Resources

- `design-expert`, `design-system-docs` and `plan-expert` skills: the three stages this skill runs.
