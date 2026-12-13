# Conventions additions

Appended to .claude/wiki-conventions.md after the template body. Write all labels and descriptions in the vault's language.

## Tag vocabulary (always)

```markdown
## Tag vocabulary

Tags are the most direct retrieval signal. **Only use tags from this list.**
Never invent tags without updating this section first.

Each page carries exactly **1 category tag** + **0-3 area tags** + **0-1 role tag**.

### Category tags (required, exactly 1)

| Tag | When to use |
|-----|-------------|
[One row per category in CATEGORIES — descriptions in LANGUAGE]
| `[category]` | [one-line description] |

### Domain area tags (0-3, only those that apply)

| Tag | Covers |
|-----|--------|
[One row per tag in DOMAIN_TAGS — descriptions in LANGUAGE]
| `[tag]` | [one-line description] |

### Technical role tags (0-1, only if applicable)

| Tag | When to use |
|-----|-------------|
| `core` | Central to the business; high expected query frequency |
| `pattern` | Documents a reusable design pattern |
| `contract` | Defines an interface or agreement between layers |
| `setup` | Configuration or initialization instructions |

### Prohibitions

- **Never** use synonyms of existing tags.
- If a tag seems necessary but isn't in the list: add it here first, then use it.
```

## Repository namespace (only when 2 or more repos)

**If `REPOS` has 2 or more entries**, additionally append this section
(translate headings and prose into `LANGUAGE`, keep code/paths verbatim):

```markdown
## Repository namespace (multi-repo)

This vault documents [N] repositories: [list of REPOS names]. To avoid collisions
between entities that repeat across repos (e.g. a `User` model that exists in more
than one Laravel repo), apply this convention whenever an entity name is ambiguous
across repos:

- Prefer subfolders per repo inside the relevant category:
  `entities/[repo-name]/[entity].md` instead of `entities/[entity].md`.
- If a flat structure is preferred instead, prefix the filename with the repo slug:
  `[repo-name]-[entity].md`.
- Only apply this when the same conceptual name exists in **2 or more** repos —
  do not namespace entities that are unique to a single repo.
- The repo slug to use is the `Name` column value from the Repositories table in
  `wiki/sync-config.md`.

### Prohibitions

- **Never** create two pages with the same file name for entities that belong to
  different repos — this is the collision this convention exists to prevent.
```
