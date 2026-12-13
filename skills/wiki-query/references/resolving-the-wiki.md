# Resolving the wiki

Shared by every wiki skill that needs to find the vault. Look upward from the current working directory:

```bash
test -f wiki/index.md && echo "local" || (test -f wiki/wiki/index.md && echo "local-nested" || echo "missing")
```

- `local`: the vault root is the current directory; the entry point is `wiki/index.md`.
- `local-nested`: a wiki repo was cloned into `wiki/` and its pages are in `wiki/wiki/`. The vault root is `wiki/`; resolve every page path relative to `wiki/wiki/`.
- `missing`: check whether `AGENTS.md` or `CLAUDE.md` at the project root (in that order) mentions a custom wiki location; if so, use it as the entry point. Otherwise tell the user that no wiki was found and suggest `/wiki-init` to create one or `/wiki-connect` to clone an existing one. Ask before running either; do not start `wiki-init` on your own for a query or a sync.

## Refreshing a git-backed wiki

If the vault is inside a git repository, pull at most once every 6 hours, tracked by a marker inside the git dir (never tracked by git itself):

```bash
GIT_DIR=$(git -C <wiki-root> rev-parse --git-dir 2>/dev/null)
STAMP_FILE="$GIT_DIR/wiki-query-last-pull"
FRESH=$([ -n "$GIT_DIR" ] && find "$STAMP_FILE" -mmin -360 2>/dev/null)
```

- `$FRESH` non-empty: skip the pull, unless the user asked to refresh ("refresh the wiki", "pull latest changes").
- Otherwise: `git -C <wiki-root> pull`, then `touch "$STAMP_FILE"`.

Use the user's normal git configuration for authentication (no credential overrides); the user is present and can answer a prompt.

If the pull fails:
- Uncommitted changes, diverged history or conflicts: tell the user exactly what blocks it, including the error, and ask them to resolve it (commit, stash or decide). Do not touch the marker so the next query retries.
- Network or other transient errors: warn that the wiki may be stale and answer from the local copy. Do not touch the marker.

If the vault is not in a git repository, skip refreshing.
