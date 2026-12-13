---
name: feature-discovery
description: Use when someone has a vague feature idea or a new-feature request and it needs to become a precise, testable feature specification (and optionally a ClickUp ticket) before any planning or code.
argument-hint: [--input "<feature idea>"] [--project "<project name>"]
allowed-tools: AskUserQuestion Bash Read Skill mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_workspace_hierarchy mcp__plugin_axis-human-ai-toolbox_clickup__clickup_filter_tasks mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task_comment
effort: high
---

# feature-discovery

## Goal

Define a new feature precisely through a phased discovery conversation: surface assumptions, expose gaps and edge cases, and end with a confirmed feature spec and, if the user wants it, a ClickUp ticket ready for planning.

## Why this way

- Ambiguity found before coding is cheap; found after, it is rework. A requirement that cannot be tested is not a requirement, so vague phrases get pushed until they are measurable ("works well" becomes "responds under 200ms for 95% of requests").
- A conversation beats a form: asking one phase at a time and adapting to the answers avoids irrelevant questions and keeps the user engaged.
- Checking the agency's lessons first can save the whole interview when the feature already exists.

## Done when

- Seed idea in hand (`--input`, or the caller's description; if empty or too vague, ask "What are we building?").
- Before any interview question, `lessons-learned-check` ran (via `Skill`, seed as `--input`, project as `--project` from `AGENTS.md`, `CLAUDE.md` or `WIKI.md` when one names it). On `DECISION: reuse` the discovery stops and the Reuse Summary (`references/templates.md`) is returned with no spec and no ticket. On `continue`, matched lessons are carried as context: do not re-ask what they answer, probe the risks they name, and list them under Notes.
- Questions were asked in three phases, each as one `AskUserQuestion` call with only what is unclear from the seed and earlier answers (topics in `references/interview.md`): phase 1 clarification (3-5 questions), phase 2 functional deep dive (4-7), phase 3 edge cases, non-functional needs and rollout (3-5). Later phases adapt to earlier answers; irrelevant categories are skipped.
- A feature spec in the `references/templates.md` format exists: every requirement specific and testable, acceptance criteria verifiable, inapplicable sections removed (no empty sections).
- The spec passed `scripts/check-spec.mjs` before it was shown or turned into a ticket, then the user explicitly confirmed it, and corrections were incorporated.
- The user was asked "Would you like me to create this in ClickUp?". On yes, the `create-task` skill was invoked with the full spec and `--type US`, and the ticket id and URL were captured; on no, the spec is presented as a clean markdown block with ticket id and URL null.
- The Planning Complete summary (`references/templates.md`) was returned with feature name, ticket link/id and the next step (`plan-expert`).

## Limits

- No implementation code and no technical subtasks; decomposing the spec is the next step (`plan-expert`), triggered explicitly.
- The spec is not self-approved; only the user's confirmation closes it.
- Do not dump every question at once; phases keep answers focused.
- Do not invent answers; open items go under Open Questions.

## Resources

- `references/interview.md`: question topics per phase.
- `references/templates.md`: feature spec format, Planning Complete and Reuse Summary.
- `scripts/check-spec.mjs` (tests in `scripts/check-spec.test.mjs`), run as `node "${CLAUDE_PLUGIN_ROOT}/skills/feature-discovery/scripts/check-spec.mjs" - <<'SPEC' ... SPEC`.
- Skills `lessons-learned-check` (gate before the interview) and `create-task` (ticket creation).
