---
name: wiki-forge
description: Use when documents (transcripts, reports, PDFs, articles, notes) must become interlinked wiki pages, or when an existing wiki needs a quality pass or a merge with another wiki. Covers setup, ingest, lint and merge of a Karpathy-style LLM wiki.
allowed-tools: Read Write Edit Glob Bash AskUserQuestion
effort: high
---

# wiki-forge

## Goal

Turn raw sources into markdown pages with wikilinks and YAML frontmatter, keep `wiki/index.md` and `wiki/log.md` current, and keep the wiki consistent with its conventions. Four operations: SETUP, INGEST (single or batch), LINT, MERGE. For questions use `/wiki-query`; for guided creation of a vault use `/wiki-init`.

## Why this way

The model reads each source once, extracts the knowledge, and files it as linked pages that grow richer with every source, so knowledge accumulates instead of being re-derived at every query. Conventions in `.claude/wiki-conventions.md` make pages uniform enough that retrieval by tags, links and index works.

## Done when

- **SETUP:** the vault has `raw/`, `wiki/index.md`, `wiki/log.md`, `wiki/sources/`, `wiki/logs/`, domain categories, `CLAUDE.md` (or `WIKI.md`) and `.claude/wiki-conventions.md`, built from the plugin templates.
- **INGEST:** each source has a page in `wiki/sources/` linking every raw file it covers; thematic pages were created or extended (not duplicated); the index lists new pages; `wiki/log.md` has an entry `## [YYYY-MM-DD] ingest | Source name` with pages created, pages updated and entities extracted.
- **LINT:** `check-wiki.mjs` prints `PASS` (or its differences are fixed), every check below passes or has a reported count of fixes, and `wiki/log.md` records the results with the check numbers.
- **MERGE:** shared entities across vaults are identified and linked, or a consolidation is proposed.

## SETUP

Understand the project first; if material is given without explanation, infer from it rather than asking. Ask only what is essential and cannot be inferred: domain, source types, language (detect from the material).

Create the vault architecture:

```
vault-name/
├── CLAUDE.md                    ← Orientation: structure, sources, skills
├── .claude/wiki-conventions.md  ← Wiki standards: format, language, wikilinks
├── raw/                         ← Original sources, immutable
├── wiki/
│   ├── index.md                 ← Master catalog
│   ├── log.md                   ← Operation history
│   ├── logs/                    ← One file per sync (/wiki-sync)
│   ├── sources/                 ← One summary per ingested source
│   └── [categories]/            ← Adapted to the domain
```

Move the user's sources into `raw/`. Generate the orientation file from `${CLAUDE_PLUGIN_ROOT}/templates/wiki/wiki-md-template.md` (substitute every `{{}}` placeholder) and `.claude/wiki-conventions.md` from `${CLAUDE_PLUGIN_ROOT}/templates/wiki/conventions-template.md` (`{{VAULT_NAME}}`, `{{LANGUAGE}}`). If a template cannot be read, stop and say so rather than writing a vault from memory. Create empty `wiki/index.md` and `wiki/log.md`.

Choose `sources/` granularity from the corpus: one page per module for courses, per meeting or sprint for periodic meetings, per thread or topic for Slack/Discord, per document for articles/PDFs, per video for standalone videos, grouped by topic (or per note) for loose notes.

## INGEST

1. Read `.claude/wiki-conventions.md`; every page created or changed follows it.
2. **Namespace check (multi-repo):** if the conventions define a "Namespace convention (multi-repo)" section, determine which repo the source comes from. When the entity name already exists as a page from another repo, place the new page in a per-repo subdirectory (`entities/[repo-name]/[entity].md`) and use fully qualified wikilinks across repos. If the name is unique, put it directly in the category folder. Check `wiki/index.md` for same-named pages before deciding.
3. Read the source in full from `raw/`, classify it, and extract the domain entities the content dictates (concepts, techniques, tools, people, decisions, data, relationships).
4. Create or update pages: always one page in `sources/`; thematic pages in their categories; extend existing pages instead of duplicating.
5. Link densely with `[[wikilinks]]` per the conventions (minimum count, distribution, no broken links), update `wiki/index.md`, and write the log entry.

How to treat each source type: transcripts (clean filler, extract logical not temporal structure, keep practical examples); meetings (who said what when relevant, decisions, action items, context); reports and PDFs (respect structure, keep quantitative data, conclusions, recommendations); web articles (separate facts from opinions, record author, date, URL); user notes (high-priority primary source, keep the original intent).

**Batch:** list everything in `raw/`, order it (chronological, by complexity, or by dependency so basics exist before advanced topics), process one at a time updating index and log after each, then run LINT. When delegating pages to subagents, follow the delegation instructions in `.claude/wiki-conventions.md` and include all of its mandatory prompt elements.

## LINT

Run `node "${CLAUDE_PLUGIN_ROOT}/skills/wiki-forge/scripts/check-wiki.mjs" <vault>` first: it checks wikilinks, index coverage, log entry format, `wiki/sync.md` and the raw links of `sources/` pages. Fix every difference it lists, then read `.claude/wiki-conventions.md` and run every check below and report concrete numbers (the script covers only part of 3 and 6):

1. Frontmatter: 100% of pages carry exactly the 5 fields defined in the conventions; fix failures.
2. Language: 100% of pages in the language the conventions define.
3. Ghost links: 0 broken wikilinks. List all targets and verify each exists as a `.md` file; create the page or fix the link.
4. Density: every thematic page has at least 8 wikilinks spread through the body.
5. Incoming links: every thematic page has at least 5 incoming links; add links from related pages.
6. Raw linked: every file in `raw/` is referenced from a page in `sources/`.
7. Orphans: pages with no incoming links are connected or deleted.
8. Gaps: concepts mentioned repeatedly without their own page get one.

## MERGE

With several vaults: list them and their domains, identify shared entities, create inter-vault links or propose consolidation.

## Limits

- Do not modify anything under `raw/`: originals are the ground truth the wiki is derived from.
- Do not mix the `raw/` folders of different projects: provenance would be lost.
- Do not duplicate pages: extend the existing one, since duplicates split links and drift apart.
- Follow `.claude/wiki-conventions.md` exactly, and invent no tags or formats outside it, so lint and retrieval keep working.
- Write the vault in the language the conventions define.

## Resources

- `scripts/check-wiki.mjs`: structural check of a vault (`<vault>` is the vault root); run it in LINT.
- `${CLAUDE_PLUGIN_ROOT}/templates/wiki/wiki-md-template.md` and `conventions-template.md`: read during SETUP.
- `wiki-init` (guided setup), `wiki-connect` (attach an existing wiki), `wiki-sync` (update from code changes), `wiki-query` (answer questions).
