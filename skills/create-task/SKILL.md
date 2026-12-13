---
name: create-task
description: Use when raw input (client message, rough idea, transcribed audio) or a confirmed feature spec has to become a ClickUp task of the right type ([US], [BUG], [IMP], [TASK], [SPIKE]) filled from the agency's standard template.
argument-hint: [--input "<raw description>" | --type <US|BUG|IMP|TASK|SPIKE>]
allowed-tools: Read Bash AskUserQuestion mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_workspace_hierarchy mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task
effort: medium
---

# create-task

## Goal

Turn any raw input into a ClickUp ticket a developer can pick up without prior meetings, using the agency's unified task creation standard (Version 1.0, June 2026): classify it, fill the matching template, confirm with the user, create it in the chosen list.

## Why this way

- One task type per ticket and a fixed template keep the backlog scannable and make acceptance criteria testable by QA.
- Marking gaps instead of filling them stops invented requirements from reaching developers, who would take them as agreed scope.
- The user sees the ticket before it exists in ClickUp, because a created ticket is visible to the whole team.

## Done when

- The ticket title starts with its type in brackets, classified from the input or forced by `--type`; a `[TASK]` is titled with its area instead: `[FE]`, `[BE]` or `[DevOps]`. When two types are plausible, one line says why the chosen one fits.
- The body follows the type's template (see `references/classification-and-template.md` for the types and where templates live), with every required field filled from the input or marked `⚠ MISSING: [what's missing]`.
- Optional sections with nothing to say are omitted.
- Acceptance criteria are functional and testable by a QA engineer independently ("works correctly" does not qualify).
- Functional tickets (US, IMP) carry no implementation detail; that goes in Technical Notes or separate subtasks.
- Scope ambiguity is resolved conservatively and listed as numbered questions in an "Open Questions" section at the end.
- The ticket ends with a `Summary` of at most 3 lines: what to do, why, how to verify it is done.
- The rendered text passed `node "${CLAUDE_PLUGIN_ROOT}/skills/create-task/scripts/check-task.mjs" --template <the type's template file> -` (text piped in) before it was shown; each difference it lists was fixed.
- The user confirmed the final text, a target list was chosen (skipped if already given), and the task exists in ClickUp with the full confirmed body.
- The report shows:

```
Task successfully created in ClickUp.
Type:   <[US] | [BUG] | [IMP] | [TASK] | [SPIKE]>
Title:  <task title>
URL:    <clickup task url>
```

  plus, when any `⚠ MISSING` remains, a reminder to complete those fields before assigning.

## Limits

- Do not invent information absent from the input; mark it `⚠ MISSING`. Invented content looks authoritative downstream.
- If no template can be read, stop and say so. A reconstructed template carries invented sections that nothing downstream notices.
- Send the complete confirmed body to ClickUp, not a truncated or summarized one, so the ticket matches what the user approved.
- Language is plain and direct, no filler.

## Resources

- `references/classification-and-template.md`: task type rules, template lookup order, creation call.
- `scripts/check-task.mjs`: `node "${CLAUDE_PLUGIN_ROOT}/skills/create-task/scripts/check-task.mjs" --template <path to <type>_task_template.md> <task.md|->` checks title prefix, headings, placeholders and per-type rules; prints `PASS` or the differences.
- Skills `feature-discovery` (hands over a confirmed spec with `--type US`) and `backlog-proposal` (accepted proposals become tickets here).
