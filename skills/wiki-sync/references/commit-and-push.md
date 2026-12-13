# Commit and push

Run only after the user answered "Yes, commit and push" to the offer.


#### 1. Stage only the wiki folder

```bash
git add wiki/
```

Do not use `git add -A` or `git add .`. Never stage files outside `wiki/`
(`raw/`, `local/`, or any other directory the user may have changed
independently). This skill only modifies content inside `wiki/`, so the
stage must be scoped to match.

#### 2. Check that there is something to commit

```bash
git diff --cached --stat
```

If there are no staged changes (edge case — Step 2 already stops early when
there are no diffs, but guard against it anyway), inform the user:

> No wiki files were changed — nothing to commit.

Then stop. Do not proceed to commit or push.

#### 3. Build the commit message

Reuse the per-repo hash ranges and wiki-change lists already computed in
Steps 5–7. Format:

```
wiki-sync: update from [repo.name]@[old-hash]..[new-hash]
```

If multiple repos had changes, list each on its own line:

```
wiki-sync: update from repo-a@aaa1111..bbb2222, repo-b@ccc3333..ddd4444
```

After the subject line, add a body listing the wiki pages affected:

```
Updated: page-a, page-b
Created: page-c
Deleted: page-d
```

Omit any category that has no entries (e.g., if nothing was deleted, do not
include the `Deleted:` line).

#### 4. Commit

```bash
git commit -m "<message>"
```

#### 5. Push

```bash
git push 2>&1
```

Capture both stdout and stderr and interpret the result:

**Success** — the push exits 0:

Tell the user the changes were pushed, mentioning the remote and branch
(e.g., `origin/main`).

**Authentication failure** — stderr contains patterns like "could not read
Username", "Authentication failed", "Permission denied", "403", or a
username/password prompt failure:

Tell the user:

> The push failed because git could not authenticate. This usually means
> the credential flow needs an interactive prompt that cannot run from
> this automated session.
>
> Please run this command yourself in your own terminal:
> ```
> git push
> ```
> Your system's native credential dialog (Git Credential Manager, browser
> OAuth flow, SSH passphrase prompt) will appear and let you authenticate.

Then stop. Do not retry.

**Any other failure** (e.g., rejected because the remote has new commits,
diverged histories, protected branch, hook failure):

Report the exact error to the user and tell them to resolve it manually
(pull, rebase, or whatever their workflow requires). **Never** run
`git push --force` or any force-push variant automatically, under any
circumstance.

---

