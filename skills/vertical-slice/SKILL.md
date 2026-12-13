---
name: vertical-slice
description: Use when a developer wants to split one complete ClickUp user story ([US]) into thin vertical slices numbered in implementation order. Each slice is independently deployable (at most 2 working days and 24 files), sized against the repo's merged-PR history and the list's ClickUp time-in-status, and created as a subtask on the story after confirmation. Developer-only; rejects anything that is not a complete user story.
argument-hint: --ticket-id <id> [--window-days <n>] [--dry-run]
allowed-tools: Read Grep Glob Bash AskUserQuestion TaskCreate mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task_time_in_status mcp__plugin_axis-human-ai-toolbox_clickup__clickup_filter_tasks mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_bulk_tasks_time_in_status mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_add_task_link mcp__plugin_axis-human-ai-toolbox_clickup__clickup_update_task
effort: high
disable-model-invocation: true
---

# vertical-slice

## Goal

Turn one complete ClickUp user story into the fewest slices that each ship observable behaviour on their own, in under 2 working days, and hand each over as a ClickUp subtask that a developer or an agent can pick up without a meeting.

A slice is a thin path through every layer a user or consumer needs, never a layer on its own. Done means deployable, even when a feature flag still hides it. The approach follows [MinimumCD](https://minimumcd.org/): small batches, a trunk that can always be released, deploying kept separate from releasing.

## Why this way

Layers deliver no observable behaviour and pile up untested contract risk; slices through the whole flow can be deployed, tested and reviewed alone. Sizing comes from the repo's own delivery history and ClickUp time-in-status rather than gut feel, but the 2-day limit is a ceiling the baseline can only tighten. Every file, symbol and acceptance-criteria string in a slice must come from code or the story itself, because a slice with invented names sends the implementer in the wrong direction. The Requirement Inventory and Slice Ledger are kept for the whole conversation so detours do not silently drop a requirement.

The skill is developer-only. Claude Code has no role permissions, so the role gate is advisory; `disable-model-invocation: true` is what keeps routers and other agents from starting it.

## Done when

- The role gate was passed: the developer answered engineer/developer, tech lead or CTO. Any other role was redirected (`/create-task --type US` to capture the story, `/backlog-proposal` to analyse an idea) and the run stopped.
- A `--ticket-id` was given and the story was fetched through the ClickUp MCP. It is a `[US]` story (or the developer explicitly overrode, and the override is in the final report) and passed the completeness check against `${CLAUDE_PLUGIN_ROOT}/templates/clickup/us_task_template.md`. Gaps were rejected or carried as an accuracy warning on every slice.
- Existing `[SLICE` subtasks, scope (full-stack, frontend only, backend only) and feature-flag answers were resolved. The other side's code, when needed, was read from a path the developer gave and never changed.
- Codebase discovery and the sizing baseline were done (sources stated in one line; defaults used when there is no data).
- The Requirement Inventory has every acceptance criterion, copy string, enum value, URL, rule and design state, and every row is covered by a slice. The Slice Ledger is current.
- Every slice was rendered from `${CLAUDE_PLUGIN_ROOT}/templates/clickup/vertical_slice_template.md` (read fresh) and passed `check-slice.mjs`. Each passes the deployability test (observable behaviour, deployable without waiting, behaviour not a layer).
- The preview was shown and the developer confirmed. With `--dry-run` it stopped there, printing the exact calls that would be sent and writing nothing.
- On confirmation, subtasks were created in order 1..N on the story, counterparts linked, earlier slices updated only if the developer agreed, and the final report and Slice Ledger were printed.

## How to approach it

Work through the stages in this order; each reference holds the detail.

1. Role gate, fetch and validate the story, scope and flag questions, discovery, baseline: `references/intake-and-baseline.md`.
2. Inventory, slicing, counterparts and contract points: `references/slicing.md`.
3. Render, check, preview, create, report: `references/render-and-create.md`.
4. When the developer pushes back or before the preview: `references/pushback-and-checks.md`.

Scripts are called from the project root through `${CLAUDE_PLUGIN_ROOT}/skills/vertical-slice/scripts/` (`slice-baseline.mjs`, `check-slice.mjs`).

## Limits

- Slice only a complete `[US]` ClickUp ticket fetched through the MCP. Free text, bugs, tasks and incomplete stories are sliced only with the developer's explicit say-so, because slicing a vague story produces confident, wrong slices.
- A slice is at most 2 working days of active work and at most 24 changed files. Up to 45 files is allowed only for shallow changes (renames, moves, call-site updates) with a one-line reason, and for no more than 1 in 10 slices. Larger batches miss the deployability goal.
- Render every slice from the template and pass `check-slice.mjs` before showing or creating it; if the template cannot be read, stop. A rebuilt-from-memory template drifts from what the team relies on.
- Name only files, symbols and operations read from code, cited as `path :: symbol (line)`. Unknowns go to a "Grounding gaps" list in chat, never into a slice. Reproduce story strings, enum values, URLs and acceptance-criteria wording character for character.
- After any detour, fold the outcome into its slice, reprint the Inventory and Ledger and name the next pending slice; otherwise the two tables drift from reality.
- Write no source code and create no files in the project; implementation happens later from each slice's technical prompt.
- Keep developer names from the delivery baseline in chat; do not copy them into ClickUp.
- Create or change only slices the developer confirmed in the preview; ClickUp edits are visible to the whole team.

## Resources

- `references/intake-and-baseline.md`: read at the start; role gate, story validation, scope and flag questions, codebase discovery, sizing baseline.
- `references/slicing.md`: read when cutting; Requirement Inventory, slicing strategies, Slice Ledger, counterparts, contract points.
- `references/render-and-create.md`: read once slices are cut; rendering, checks, preview, ClickUp creation, final report.
- `references/pushback-and-checks.md`: read on pushback or before the preview; common objections, red flags, final self-check.
- `scripts/slice-baseline.mjs`, `scripts/check-slice.mjs`: deterministic baseline and structure check.
