---
name: wiki-sync
description: Use when the wiki may be out of date with its source repositories: the user asks to sync or update the wiki, or commits landed on a repo's base branch since the last sync. Diffs each repo against its configured base branch, whatever branch is checked out locally.
allowed-tools: Read Write Edit Bash AskUserQuestion
effort: medium
---

# wiki-sync

## Goal

Bring the wiki up to date with what changed in each source repo since the last sync, reading only the diff, and record what was done.

## Why this way

Re-scanning a codebase on every sync is slow and rewrites pages that did not change. Diffing the remote base branch in a private bare clone is cheap, independent of the user's checked-out branch, and never touches their working tree. `wiki/sync-config.md` and `.claude/wiki-conventions.md` are the single source of truth for repos, patterns and standards, so the skill hardcodes none of them. Use the wiki's language (see conventions) for everything shown to the user and written into pages.

## Done when

- Every repo in `wiki/sync-config.md` was diffed from its last synced hash to `origin/<base_branch>` in `wiki/.sync-cache/<repo>`.
- Pages affected by files that match impact patterns are updated, created, deleted or renamed following the conventions; no `[[wikilink]]` in the touched pages is broken.
- `wiki/index.md` reflects created and deleted pages.
- `wiki/sync.md` holds the new hash and date per repo (only when the sync completed).
- `node "${CLAUDE_PLUGIN_ROOT}/skills/wiki-forge/scripts/check-wiki.mjs" <vault>` prints `PASS` (fix every difference it lists, including a malformed `wiki/sync.md` or index).
- `wiki/logs/YYYY-MM-DD.md` exists and the user got the sync report.
- The user was offered commit and push, and got what they chose.

## How

1. **Load config.** Read `.claude/wiki-conventions.md` and `wiki/sync-config.md`. If the config is missing, say: "wiki/sync-config.md not found. Run /wiki-init to configure repos, or create it manually." and stop. Parse `REPOS` (`name`, `remote_url`, `stack`, `base_branch`; empty or absent base branch means `main`), per-repo impact patterns and the no-impact patterns. If there are no repos (empty table or `(none)`), say "No source repos configured in wiki/sync-config.md. Nothing to sync." and stop.
2. **Ensure the bare clones** at `wiki/.sync-cache/<repo.name>` and the `.sync-cache/` line in `wiki/.gitignore`, following `${CLAUDE_PLUGIN_ROOT}/skills/wiki-init/references/bare-clone-cache.md`. From here on a repo's path always means that cache, never a local working copy.
3. **Read `wiki/sync.md`** (table `Repo | Last synced hash | Date`). With no entry for a repo, this is its first sync: take the tip via `git -C <cache> rev-parse --short origin/<base_branch>` and treat every file from `git -C <cache> ls-tree -r --name-only origin/<base_branch>` as Added.
4. **Diff.** `git -C <cache> fetch origin <base_branch>`, then `git -C <cache> log <last-hash>..origin/<base_branch> --name-status --pretty=format:""`. Statuses: `A`, `M`, `D`, `R<score>`. If every repo is empty, say "Everything is up to date. No changes since last sync." and stop without modifying anything.
5. **Classify** each changed file as impact (matches the repo's impact patterns) or no impact (matches a no-impact pattern or no impact pattern). Only impact files are processed.
6. **Apply changes**, following the conventions:
   - Added or modified: read the file from the remote branch with `git -C <cache> show origin/<base_branch>:<path>`; find the covering pages through `wiki/index.md`; amplify them, adding only what the change introduces; create a page only when a meaningful new concept has none; update the index when a page is created.
   - Deleted: delete the wiki page only if it documents just that file; otherwise remove the section. Remove it from the index and fix every wikilink pointing at it.
   - Renamed: cosmetic rename means update path references only; a change of purpose is Delete plus Add; rename any page named after the old file together with the index entry and inbound wikilinks.
   - Afterwards scan the modified pages for wikilinks that do not resolve and fix them.
7. **Update `wiki/sync.md`** with the new short hash and today's date for each repo.
8. **Write the log and report** in the formats of `references/log-and-report.md`.
9. **Offer commit and push** with `AskUserQuestion` ("Do you want to commit and push these wiki changes now?": "Yes, commit and push" / "No, I'll do it manually"). On No, stop. On Yes, follow `references/commit-and-push.md`.

## Limits

- Read only the files in the diff: re-reading the codebase defeats the purpose of an incremental sync.
- Read file contents from `origin/<base_branch>` in the cache, not the working tree: the local checkout may be on another branch.
- Amplify existing pages instead of rewriting them, and delete a page only when the whole concept it documents was removed: one changed file rarely invalidates a page.
- Leave `wiki/sync.md` untouched if the sync failed or stopped partway: a wrong hash would silently skip commits next time.
- Apply changes without asking for confirmation; the only question is the commit offer at the end, because applying is what the user asked for.
- Take standards from `.claude/wiki-conventions.md` and patterns, repos and branches from `wiki/sync-config.md`; do not invent or hardcode them. Repo paths are always `wiki/.sync-cache/<repo.name>`.
- Stage only `wiki/` when committing, and never force-push: the sync must not sweep up the user's unrelated changes or rewrite shared history.

## Resources

- `${CLAUDE_PLUGIN_ROOT}/skills/wiki-forge/scripts/check-wiki.mjs`: structural check of the vault; run it before reporting.
- `${CLAUDE_PLUGIN_ROOT}/skills/wiki-init/references/bare-clone-cache.md`: read when a cache clone is missing or fails.
- `references/log-and-report.md`: read when writing the sync log and the final report.
- `references/commit-and-push.md`: read when the user accepts the commit offer.
- `wiki-init` creates the config this skill reads; `wiki-query` answers from the result.
