# Bare clone cache

Shared by wiki-init and wiki-sync. Gives /wiki-sync a local mirror of each source repo so it never depends on the user's working copies.

1. Compute `CACHE_PATH = wiki/.sync-cache/[repo.name]`.

2. Check if `CACHE_PATH/HEAD` exists (marker of a valid bare repo).
   If it already exists, skip to the next repo.

3. If it does not exist, clone:

   ```bash
   git clone --bare [repo.remote_url] wiki/.sync-cache/[repo.name]
   ```

   After the clone succeeds, configure the fetch refspec so that
   `origin/[branch]` references work (bare clones default to mapping
   remote heads directly into `refs/heads/`):

   ```bash
   git -C wiki/.sync-cache/[repo.name] config remote.origin.fetch "+refs/heads/*:refs/remotes/origin/*"
   git -C wiki/.sync-cache/[repo.name] fetch origin
   ```

4. If the clone fails, classify the error from stderr:

   **Authentication problem** — stderr contains patterns like "could not read
   Username", "Authentication failed", "Permission denied", "403", or a
   username/password prompt failure:

   Tell the user:

   > The clone failed because git could not authenticate. This usually means
   > the credential flow needs an interactive prompt that cannot run from
   > this automated session.
   >
   > Please run this command yourself in your own terminal:
   > ```
   > git clone --bare [repo.remote_url] wiki/.sync-cache/[repo.name]
   > ```
   > Your system's native credential dialog (Git Credential Manager, browser
   > OAuth flow, SSH passphrase prompt) will appear and let you authenticate.
   > Once it finishes, let me know and I will continue from here.

   After the user confirms, verify the clone landed by checking that
   `CACHE_PATH/HEAD` exists. If it does, configure the fetch refspec as
   described in step 3 above, then continue.

   **Repository not found** — stderr contains patterns like "repository not
   found", "not found", "does not exist":

   Tell the user the URL appears incorrect and ask them to provide the
   correct one. Update `repo.remote_url` with the corrected value, also
   update the `Remote URL` cell for this repo in `wiki/sync-config.md`,
   and retry the clone.

After processing all repos, ensure `wiki/.gitignore` contains the line
`.sync-cache/`:
- If `wiki/.gitignore` does not exist, create it with `.sync-cache/` as
  its only line.
- If the file exists, check whether it already contains `.sync-cache/`.
  Only append the line if it is missing — never duplicate it.
