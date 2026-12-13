---
name: wiki-query
description: Use when the user asks about the project's documented knowledge (architecture, modules, entities, flows, decisions), says "what does the wiki say about" or "search my notes", or before investigating the codebase for a question the wiki might already answer. Also the entry point to find out whether a wiki exists and which wiki skill to run next.
allowed-tools: Read Glob AskUserQuestion Bash
effort: low
---

# wiki-query

## Goal

Answer a question from the vault's wiki pages, citing the pages used, with the least reading needed.

## Why this way

The wiki is compiled knowledge: the index already says what each page holds, so reading the index and two or three pages is faster and cheaper than searching the code, and the answer stays consistent with what the team documented. Answering from general knowledge would defeat the point.

## Done when

- The vault was located (and, if it is git-backed and stale, refreshed), or the user was told clearly that none exists and which skill creates or connects one.
- The answer comes from the pages consulted and ends with `> Sources: [[page-1]], [[page-2]]`.
- If the wiki lacks the information, the answer says so and suggests `/wiki-forge` to ingest it (or `/wiki-sync` if the question is about recent code changes).

## How

1. **Find and refresh the wiki** as described in `references/resolving-the-wiki.md`. The pull is gated on a 6-hour marker, so it is cheap to check on every query.
2. **Read `index.md`** and pick the 1-3 pages that fit the question. Open only those.
3. **Follow wikilinks** only when a linked page is needed to complete the answer; stop after 2-3 pages.
4. **Synthesize** a direct answer with the source references.
5. **Go to `raw/`** only for an exact verbatim quote, when the wiki lacks the detail, or to verify something specific. Check the page in `sources/` for that raw file first; it bridges the wiki and the original.

When the wiki looks stale relative to the question (recent commits, renamed modules), say so and suggest `/wiki-sync` instead of patching the answer from the code.

## Limits

- Do not grep or launch agents to search the wiki: the index exists to avoid brute-force search.
- Do not read every page "just in case": it burns context without improving the answer.
- Do not answer from general knowledge when the topic is not documented: say it is not in the wiki.
- Do not run `git reset --hard` or any destructive command to force a pull: local uncommitted wiki changes may be the user's work.
- Do not start `wiki-init` automatically when no wiki is found: creating a vault is a decision for the user.
- Raw sources are immutable; read them, never edit them.

## Resources

- `references/resolving-the-wiki.md`: read first on every query; also the shared recipe for the other wiki skills.
- `wiki-init`, `wiki-connect` (no wiki yet), `wiki-sync` (wiki behind the code), `wiki-forge` (new documents to ingest).
