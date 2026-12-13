---
name: wiki-init
description: Use when a project has no wiki yet and the user wants to create one from scratch (folder structure, CLAUDE.md, wiki-conventions.md, sync-config.md, first ingest). To attach a wiki that already exists in another repository, use wiki-connect instead.
allowed-tools: Read Glob Write Edit Bash AskUserQuestion
effort: high
---

# wiki-init

## Goal

Leave the current directory with a working LLM wiki vault, adapted to the project's domain: folders, orientation files, conventions, the repo watch list for `/wiki-sync`, an empty index and log, and optionally a first ingest via `/wiki-forge`.

## Why this way

The vault is what every later wiki skill reads first. If the conventions, tags and sync config are wrong or generic, every page written afterwards inherits the problem, so this is the one place worth asking the user a few questions up front. The wiki exists so agents consult documented knowledge before grepping code; the pointer section in the project instructions file is what makes that happen.

## Done when

- `wiki/` exists with `sources/`, `logs/`, one folder per agreed category, plus `raw/` (with `raw/<repo>/` per source repo) and `local/`.
- `CLAUDE.md` (vault orientation), `WIKI.md` (initialization marker), `.claude/wiki-conventions.md` (with tag vocabulary, plus the namespace section when 2+ repos), `wiki/sync-config.md`, `wiki/index.md` and `wiki/log.md` exist, written in the chosen language.
- Each source repo has a row in `wiki/sync-config.md` (name, remote URL, stack, base branch), a `raw/<repo>/README.md`, and a bare clone in `wiki/.sync-cache/<repo>`, with `.sync-cache/` listed in `wiki/.gitignore`.
- The project's `AGENTS.md` (or `CLAUDE.md` if there is none) has a `## Wiki` section pointing to `WIKI.md`.
- The user has a short report of what was created and was offered the first ingest.

## How

Start by looking at the directory (`ls -la`). If `CLAUDE.md` or `wiki/` already exist, tell the user the skill will only create what is missing and will not overwrite content.

**Ask the basics in one `AskUserQuestion` call:** vault name; wiki language (English, Español, Português, Other); project type (SaaS / web app, API / backend, Mobile app, Notes / knowledge base); number of source repos (None, 1, 2, Three or more).

**If there are repos, ask in one call:** a list of repos, one per line as `name | relative-path | base-branch` (base branch optional, defaults to `main`; example `api | ../my-api | main`), and whether there are documents to ingest now (a folder to name, already in `raw/`, or none).

**Per repo, infer the stack and the remote URL.** Stack: classify from marker files at the repo path (table in `references/stack-and-categories.md`). Remote: `git -C <path> remote get-url origin`; if it fails, ask the user for the URL.

**Derive categories and 8-12 domain tags** from project type and name (suggestions in `references/stack-and-categories.md`), show them, and ask whether they look right or need adjusting. Apply the adjustments.

**Create the vault.** Folders first, then the files. Templates that ship with the plugin live in `${CLAUDE_PLUGIN_ROOT}/templates/wiki/`; if one cannot be read, stop and say so instead of writing from memory.

- `CLAUDE.md`: fill `${CLAUDE_PLUGIN_ROOT}/templates/wiki/wiki-md-template.md` with `{{VAULT_NAME}}`, `{{PROJECT_DESCRIPTION}}` (1-2 sentences in the vault language), `{{LANGUAGE}}`, `{{WIKI_CATEGORIES}}` (category plus a one-line description each), `{{RAW_STRUCTURE}}` (one line per repo: `  raw/[name]/  → Source: [path] ([stack], base branch: [base_branch])`) and `{{SOURCES_DESCRIPTION}}` (a Repo / Relative path / Technology / Base branch table, or a sentence about the content source when there are no repos). Skip if a `CLAUDE.md` with project content already exists; `AGENTS.md` does not make it redundant because it never holds vault structure.
- `.claude/wiki-conventions.md`: fill `${CLAUDE_PLUGIN_ROOT}/templates/wiki/conventions-template.md` with `{{VAULT_NAME}}` and `{{LANGUAGE}}`, then append the sections in `references/conventions-additions.md`. Skip if it already exists.
- `wiki/sync-config.md`, `wiki/index.md`, `wiki/log.md`, `raw/<repo>/README.md`, `WIKI.md` and the `## Wiki` section for the instructions file: bodies in `references/vault-files.md`. For the instructions file use `AGENTS.md` if it exists, otherwise `CLAUDE.md`; never duplicate an existing `## Wiki` section.
- Bare clones: follow `references/bare-clone-cache.md` for each repo.

**Report and offer the first ingest.** List language, type, repos (name, remote URL, stack, base branch) and the files created. Then ask whether to run the initial ingest now (source repos, documents already in `raw/`, or later). If yes, run the batch ingest of `wiki-forge` over `raw/`; if no, close with: "Vault ready. When you want to create the initial documentation, run `/wiki-forge`."

## Limits

- Do not overwrite existing `CLAUDE.md`, conventions, or wiki content: the user may have curated them.
- Do not read templates from the working directory; resolve them through `${CLAUDE_PLUGIN_ROOT}`, because the working directory is the user's project, not the plugin.
- Do not modify source repos: the skill only reads them, and `raw/` content is immutable by convention.
- Write the vault's prose in the chosen language, keep code, paths and tag names verbatim, so conventions and tooling stay stable.
- On git authentication failures, hand the command to the user instead of retrying: the credential dialog cannot run from this session.

## Resources

- `references/stack-and-categories.md`: read when inferring a repo's stack or proposing categories.
- `references/conventions-additions.md`: read when writing `.claude/wiki-conventions.md`.
- `references/vault-files.md`: read when writing sync-config, index, log, raw README, WIKI.md or the instructions-file section.
- `references/bare-clone-cache.md`: read when creating the `.sync-cache` clones (also used by wiki-sync).
- Companion skills: `wiki-forge` (ingest), `wiki-sync`, `wiki-query`, `wiki-connect`.
