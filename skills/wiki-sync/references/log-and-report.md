# Sync log and report formats

## Log file


Create `wiki/logs/YYYY-MM-DD.md` (today's date).
If the file already exists (multiple syncs today), append to it.

Write all section headings, labels, and descriptions in the language
defined in `wiki-conventions.md` (loaded in Step 0). The structure below
is a template — translate every heading and label to match that language:

```markdown
# Sync — YYYY-MM-DD

## Summary

[For each repo:]
- [repo.name]: `<old-hash>` → `<new-hash>` (<N> commits)

## Wiki changes

### Pages updated
- `path/page.md` — brief description of what changed

### Pages created
- `path/page.md` — reason

### Pages deleted
- `path/page.md` — reason

## Diff files with wiki impact (<N> of <total>)

| File | Repo | Status | Action taken |
|------|------|--------|--------------|
| `path/to/file` | repo-name | M | Updated `wiki/page.md` |

## Diff files without wiki impact (<N> ignored)

`tests/SomeTest.php`, `composer.lock`, ...
```

---

## Step 7 — Report to the user

```
Wiki sync complete.

[For each repo:]
[repo.name]: <old-hash> → <new-hash>  (<N> files changed)

Wiki changes:
  Updated:  page-a, page-b
  Created:  page-c          (if any)
  Deleted:  page-d          (if any)

Log: wiki/logs/YYYY-MM-DD.md

Ignored (no wiki impact): tests/SomeTest.php, composer.lock, ...
```

---

