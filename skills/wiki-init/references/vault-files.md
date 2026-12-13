# Vault file templates

Bodies of the files wiki-init writes. Write all prose in the vault's language.

## wiki/sync-config.md

**If `REPOS` has repos:**

```markdown
# Wiki Sync — Repository Configuration

Read automatically by `/wiki-sync` at the start of each sync.
Edit this file to add, remove, or modify source repos.

---

## Repositories

| Name | Remote URL | Stack | Base branch |
|------|------------|-------|-------------|
[One row per repo in REPOS]
| [name] | [remote_url] | [stack] | [base_branch] |

`Base branch` is the remote branch `/wiki-sync` diffs against for that repo
(e.g. `main`, `master`). Defaults to `main` if left empty.

---

## Patterns with wiki impact

[For each repo, generate patterns based on its stack:]

### [repo-name] ([stack])

[Laravel / PHP]
- `app/Models/*.php`
- `app/Services/*.php`
- `app/Http/Controllers/*.php`
- `routes/api.php`
- `database/migrations/*.php`
- `composer.json`

[Angular / TypeScript]
- `src/app/**/*.ts`
- `package.json`

[Node / Express / NestJS]
- `src/**/*.ts`
- `routes/**/*.ts`
- `models/**/*.ts`
- `package.json`

[Django / Python]
- `**/models.py`
- `**/views.py`
- `**/serializers.py`
- `**/urls.py`
- `requirements.txt`

[Rails / Ruby]
- `app/models/**/*.rb`
- `app/controllers/**/*.rb`
- `config/routes.rb`
- `Gemfile`

[Go]
- `**/*.go` (exclude `*_test.go`)
- `go.mod`

[Unknown stack — use generic patterns]
- `src/**/*.{ts,js,py,php,rb,go,java}`
- `README.md`

---

## Patterns without wiki impact

- Tests: `tests/`, `*.spec.ts`, `*.test.ts`, `*_test.go`, `*Test.php`
- Assets: `*.svg`, `*.png`, `*.jpg`, `*.gif`, `*.ico`
- Lock files: `*.lock`, `package-lock.json`, `composer.lock`
- Build output: `dist/`, `build/`, `.next/`, `vendor/`, `node_modules/`
- IDE: `.vscode/`, `.idea/`, `*.iml`
- Translations: `lang/`, `i18n/`, `locales/`
```

**If `REPOS = []`:**

```markdown
# Wiki Sync — Repository Configuration

This vault has no associated source repositories.
Content comes from documents placed in `raw/`.

To add repos in the future: add rows to the Repositories table
(including a `Base branch` column) and define their wiki impact patterns.

---

## Repositories

(none)
```

## wiki/index.md

Write in `LANGUAGE`:

```markdown
# Index — [VAULT_NAME]

Master catalog of all wiki pages.
Mandatory entry point for any query with `/wiki-query`.

---

[One section per category in CATEGORIES:]

## [Category]

| Page | Summary | Answers |
| ---- | ------- | ------- |
| *(empty — filled by `/wiki-forge`)* | | |
```

**If `REPOS` is non-empty**, append this additional section after the category
sections (translate the heading and placeholder text into `LANGUAGE`):

```markdown
---

## By Repository

Same pages as above, grouped by source repository instead of category —
useful when working inside a single repo.

[One subsection per repo in REPOS:]

### [repo.name]

| Page | Category |
| ---- | -------- |
| *(empty — filled by `/wiki-forge`)* | |
```

## wiki/log.md

Write in `LANGUAGE`:

```markdown
# Operation Log — [VAULT_NAME]

History of ingest, lint, and sync operations.
Updated automatically by `/wiki-forge` and `/wiki-sync`.

---
```

## raw/[repo]/README.md

For each repo in `REPOS`, create `raw/[repo.name]/README.md`:

```markdown
# [repo.name]

Source repository: `[repo.path]`
Stack: `[repo.stack]`
Base branch: `[repo.base_branch]`

Files in this directory are immutable sources.
Do not modify directly — use `/wiki-forge` to ingest them.
```

## WIKI.md

Write in `LANGUAGE`:

```markdown
# Wiki — [VAULT_NAME]

This project has a knowledge wiki in `wiki/`.
Consult it before investigating the codebase.

## How to use

- **Query**: use `/wiki-query` or ask about any component, module, or pattern.
- **Sync**: use `/wiki-sync` to bring the wiki up to date with recent commits.
- **Ingest**: use `/wiki-forge` to process new documents placed in `raw/`.

## Entry point

`wiki/index.md` — master catalog of all documented pages, organized by category
and, when there are multiple repos, also by repository.
```

## Wiki section for AGENTS.md / CLAUDE.md

Ensure the project's instructions file instructs agents to always consult the wiki
before reading source code. Resolve this independently of Step 5.2 (which always
targets the vault-orientation `CLAUDE.md`): use `AGENTS.md` if it exists, otherwise
`CLAUDE.md`, matching the general-instructions convention `orchestrate` follows. If
both exist, prefer `AGENTS.md` and leave `CLAUDE.md` as the vault-orientation file.

**If neither `AGENTS.md` nor `CLAUDE.md` exists:** create `CLAUDE.md` with the following content (in `LANGUAGE`):

```markdown
# [VAULT_NAME]

## Wiki

This project has a documented knowledge wiki. Before investigating the codebase for
any architecture, module, pattern, or domain question, **always read `WIKI.md` first**
and use `/wiki-query` to find documented information.
Do not grep the codebase for facts that may already be in the wiki.

- Entry point: `WIKI.md`
- Full catalog: `wiki/index.md`
```

**If `AGENTS.md` or `CLAUDE.md` already exists:** check whether it contains a `## Wiki` section.
- If **not present**: append the following block at the end of the file (in `LANGUAGE`):

  ```markdown
  ## Wiki

  This project has a documented knowledge wiki. Before investigating the codebase for
  any architecture, module, pattern, or domain question, **always read `WIKI.md` first**
  and use `/wiki-query` to find documented information.
  Do not grep the codebase for facts that may already be in the wiki.

  - Entry point: `WIKI.md`
  - Full catalog: `wiki/index.md`
  ```

- If **already present**: skip — do not duplicate.
