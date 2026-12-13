---
name: lessons-learned-check
description: Use when a feature discovery is about to start and the agency may already have built something similar; searches the "Lecciones aprendidas" ClickUp list, scores each lesson from 0 to 1 and asks whether to continue the discovery or reuse what exists.
argument-hint: [--input "<feature idea>"] [--project "<project name>"] [--list-id <clickup list id>]
allowed-tools: Read Bash AskUserQuestion mcp__plugin_axis-human-ai-toolbox_clickup__clickup_filter_tasks mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task_comment
effort: medium
---

# lessons-learned-check

## Goal

Before a discovery interview starts, find out whether a similar feature was already built in the agency, so the PM can reuse the lesson instead of rediscovering it. This is a gate: find, score, offer, ask, return. It does not ask discovery questions.

## Why this way

- Lessons live in one ClickUp list; reading all of it (every page) is the only way to avoid scoring from a partial view.
- A score without a reason is noise, so each match explains what overlaps and what differs.
- The report format is fixed and checked by a script so downstream readers and tools can rely on it.

## Done when

- Inputs resolved: the idea from `--input` (or the caller's seed; if empty ask "What feature are you about to discover?"); the project from `--project`, else from the working directory's `AGENTS.md`, `CLAUDE.md` or `WIKI.md`, else empty (do not ask; it only ranks); the list from `--list-id`, default `901419286257` ("Lecciones aprendidas", Operations Area space).
- Every page of the list was read (`clickup_filter_tasks` with `list_ids`, `include_closed: true`, paging until `has_more: false` / `last_page: true`), and each plausible lesson was read in full with `clickup_get_task` (`include: ["description", "custom_fields"]`). Details in `references/scoring-and-report.md`.
- Each lesson has a similarity score `0.00` to `1.00`, two decimals, backed by a real task quoted by its ClickUp link. Matches above 0.80 are "high", above 0.70 up to 0.80 are "low confidence", the rest are dropped silently.
- With no match above 0.70, the whole output is `No se encontraron lecciones similares en Lecciones aprendidas.` and the result is `{ DECISION: "continue", MATCHES: [] }` with no question asked.
- Otherwise the report in the fixed Spanish shape of `references/scoring-and-report.md` passed `check-report.mjs` before being shown (free text follows the idea's language; headings, labels and score format stay fixed).
- The user was asked once, via `AskUserQuestion` (header "Lecciones"), "Encontré lecciones similares. ¿Seguimos con el discovery o usamos lo que ya existe?" with options **Continuar con el discovery** and **Usar lo que ya existe** (if several matches, a second question picks which lesson, up to 4, best score first).
- On reuse, the user was offered a comment on the lesson (header "Registro", **Sí, comentar** / **No**); the comment passed `check-report.mjs --comment` and was posted only after a yes.
- The result was returned:

```yaml
DECISION: continue | reuse
SELECTED_LESSON: { id, title, url, score, recommendation } | null   # only on reuse
LESSON_COMMENTED: true | false
MATCHES:
  - { id, title, url, score, confidence: high | low, project, category, reason, recommendation }
```

  When invoked directly, also print a short summary: decision, plus the selected lesson's link and recommendation when reusing.

## Limits

- If ClickUp cannot be read, say `⚠ Could not read the lessons-learned list (<reason>). Skipping the check.` and return `continue`; this check must not block a discovery.
- Do not invent matches or show a report that has not passed the checker. If `node` is unavailable, check the shape by hand and say so.
- The only write is the reuse comment, and only after the user agrees; posting failure is reported in one line and ignored. This skill creates no tickets.
- Discarded lessons are not mentioned.

## Resources

- `references/scoring-and-report.md`: loading, score table, report and comment formats.
- `scripts/check-report.mjs` (tests in `scripts/check-report.test.mjs`), run as `node "${CLAUDE_PLUGIN_ROOT}/skills/lessons-learned-check/scripts/check-report.mjs" - <<'REPORT' ... REPORT`, and with `--comment -` for the comment.
- Skill `feature-discovery`, the caller.
