---
name: backlog-proposal
description: Use when a rough feature idea needs a written analysis before it enters the backlog (problem, evidence, affected users, solution, value, scope, technical analysis, estimate, risks, open questions) using the agency's Backlog Proposal template. Not for creating implementation tickets.
argument-hint: [--project "<space or project name>"] [--doc-id <clickup doc id>] [--parent-page-id <clickup page id>] [--input "<rough idea>"] [--output local|clickup|both]
allowed-tools: Read Write Bash AskUserQuestion mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_workspace_hierarchy mcp__plugin_axis-human-ai-toolbox_clickup__clickup_search mcp__plugin_axis-human-ai-toolbox_clickup__clickup_list_document_pages mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_document_pages mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_document_page Skill
effort: medium
---

# backlog-proposal

## Goal

Turn a rough idea into a written proposal that someone who was not in the conversation can read and decide on: the problem from the user's side, the evidence it is real, and an honest view of scope, cost and risk. The output is an analysis document, not an implementation ticket. Once accepted, `create-task` turns it into a `[US]` or `[IMP]` ticket.

## Why this way

- Roles, modules, domain terms, evidence sources and the place proposals live all come from the project's ClickUp space. A proposal written with invented role names reads as authoritative and is wrong in a way reviewers do not catch, so read ClickUp before interviewing or writing anything.
- Fabricated numbers, quotes or links are worse than an empty section, because nothing downstream catches them.
- The template ships with the plugin and fixes the structure, so every proposal reads the same way for reviewers.

## Done when

- ClickUp access was verified and the project confirmed to the user in one line.
- Roles, modules, domain terms, evidence sources, parent page and language were pulled from ClickUp (or asked from the user when ClickUp does not name them) and shown to the user for correction.
- The proposal follows `templates/clickup/backlog_proposal_template.md` exactly: same sections, same order, no template placeholders or example role names left.
- Every unfillable field reads `⚠ MISSING: [what's missing]`; "None" is kept where it is the true answer.
- Section 4 (evidence) has at least one real source, or the proposal is marked confidence `Low` with a note that it rests on team judgment.
- The title names the result for the user, not the technical solution ("Show required attachments before the applicant starts", not "Add attachments checklist component").
- The problem is stated from the user's perspective: what they tried to do, where they got stuck, what it cost them. Technical content lives only in section 9.
- The document is written in the language of the ClickUp space's own docs and ends with a `Summary` of at most 3 lines (what we propose, why it is worth doing, what is needed to decide).
- The rendered text passed `node "${CLAUDE_PLUGIN_ROOT}/skills/backlog-proposal/scripts/check-proposal.mjs" --template <path to backlog_proposal_template.md> -` (text piped in) before it was shown; each difference it lists was fixed.
- The user confirmed the final text, and it was published where they chose (ClickUp doc page, `docs/backlog-proposals/<YYYY-MM-DD>-<slug>.md`, or both).
- The report lists project, title, confidence (`Low|Medium|High`), size (`S|M|L|XL`), links, and any open `⚠ MISSING` gaps, and points to `create-task` as the next step.

## Limits

- No ClickUp MCP access means stop and tell the user to connect it. Writing from memory or from the repo alone would invent the project vocabulary.
- Do not invent project vocabulary or evidence. If ClickUp does not name a role or module, ask.
- If the template file cannot be read, stop and say so; a reconstructed template drifts from the agency standard. Resolve it against this skill's directory: `<skill dir>/../../templates/clickup/backlog_proposal_template.md`.
- Do not guess the estimate. If backend, frontend or design have not reviewed it, leave the hour breakdown as `⚠ MISSING: not yet reviewed with <area>` and tick `Reviewed with backend / frontend / tech lead? ☐ No`.
- Publish the complete confirmed document, never a truncated or summarized one, so the ClickUp page matches what the user approved.
- The repo (`AGENTS.md`, `CLAUDE.md`, `DESIGN.md`) may sharpen sections 6 and 9 but never overrides ClickUp vocabulary.

## Resources

- `references/workflow.md` in this folder: where to find the vocabulary in ClickUp, the interview rounds, the publish call and the report format.
- `templates/clickup/backlog_proposal_template.md` (plugin root): the document structure.
- `scripts/check-proposal.mjs`: `node "${CLAUDE_PLUGIN_ROOT}/skills/backlog-proposal/scripts/check-proposal.mjs" --template <path to backlog_proposal_template.md> <proposal.md|->` checks headings, placeholders, filled fields and choice lines; prints `PASS` or the differences.
- Skill `create-task`: next step once the proposal is accepted.
