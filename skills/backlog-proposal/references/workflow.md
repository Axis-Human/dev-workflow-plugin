# Backlog proposal workflow detail

## 1. Access and project

Call `mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_workspace_hierarchy` first. If it fails, stop with: "No ClickUp access. This skill reads the project's roles, modules and domain vocabulary from ClickUp and will not guess them. Connect the ClickUp MCP server and run this again."

Resolve the project in this order, stopping at the first that works: `--project` / `--doc-id`; a ClickUp space, doc or ticket URL in the user's input; a ClickUp reference in `AGENTS.md`, `CLAUDE.md` or `README.md`; otherwise ask which of the spaces returned by the hierarchy. Confirm in one line ("Working against **<space>**. Pulling its roles and modules now.") because a wrong project poisons every section.

## 2. Vocabulary pages

Use `clickup_search` scoped to the space, `clickup_list_document_pages` for the doc tree and `clickup_get_document_pages` to read. Page names vary; match on intent.

| Looking for | Typical page names |
| --- | --- |
| User roles | "Ubiquitous Language", "User manuals", "Onboarding to the project", "Roles" |
| Product modules | "Infrastructure map", "Database Dictionary", module or component lists |
| Domain terms | "Ubiquitous Language", "Project dynamic" |
| Evidence data sources | "Metabase", "Pendo", "Resources", analytics or dashboard pages |
| Where proposals live | "Product Discovery", "Backlog", "Spikes" |
| Prior proposals | Sibling pages under the same parent; read one for tone and depth |

Hold roles (project casing), modules, domain terms, evidence sources, parent page and language. Show them compactly and let the user correct:

```
From <space name> in ClickUp:
  Roles:            <role>, <role>
  Modules:          <module>, <module>
  Evidence sources: <tool>, <tool>
  Proposals live:   <doc> › <parent page>
  Language:         <language>
```

## 3. Input

`--input "<text>"` is the idea. Without it, ask: "What's the idea? Paste a client message, a meeting note, or just describe it; I'll run the analysis and ask for what's missing."

## 4. Interview rounds

Ask only what the input does not answer, a few questions at a time with `AskUserQuestion`, using the ClickUp vocabulary. Stop when an answer makes the rest moot.

| Round | Pin down |
| --- | --- |
| 1 | Problem: what happens today, workaround, cost of doing nothing |
| 2 | Affected roles, frequency, severity, one concrete scenario |
| 3 | Evidence, named against the project's real data sources ("is there a query in <tool> that shows this?") |
| 4 | Solution: user flow, business rules, edge cases, permissions per role, notifications |
| 5 | Prototype link and fidelity, whether design has seen it |
| 6 | Value per role, mission impact, measurable validation signal |
| 7 | Scope in / out, possible future phases |
| 8 | Technical analysis: modules hit, data model, historical data, integrations, performance |
| 9 | Size, rough hour breakdown, confidence, assumptions |
| 10 | Risks, dependencies, open questions for client and team |

If nothing backs the problem, record confidence `Low` and a one-line note. Facts already read from ClickUp are filled in as stated assumptions instead of asked.

## 5. Filling

Replace every `{placeholder}`; keep checkbox lists and tick with `☑` (rest `☐`); delete table rows for roles that do not exist in the project. Show the proposal as a markdown block and ask "Anything to correct or add before I save it?" until confirmed.

## 6. Publish

If `--output` is not given, ask: ClickUp doc page (under the parent page from step 2; `--parent-page-id` overrides), local file, or both.

```
mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_document_page {
  document_id: "<doc id>", parent_page_id: "<parent page id>",
  name: "<proposal title>", sub_title: "Backlog proposal",
  content: "<full proposal markdown>"
}
```

Local file: slugify the title (lowercase, hyphens, no accents), create `docs/backlog-proposals/` if missing, write `<YYYY-MM-DD>-<slug>.md`.

## 7. Report

```
Backlog proposal ready.
Project: <space>   Title: <title>   Confidence: <Low|Medium|High>   Size: <S|M|L|XL>
ClickUp: <page url or —>   Local: <path or —>
```

List open gaps as `- <section>: <what's missing>`, then: "When this is accepted, run `/create-task` to turn it into a ticket."
