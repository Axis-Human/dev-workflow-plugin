---
name: wiki-connect
description: Use when the user wants to attach, link or clone a wiki that already exists in a remote Git repository so it can be queried and synced locally. To create a new wiki from scratch, use wiki-init instead.
allowed-tools: Bash AskUserQuestion
effort: low
---

# wiki-connect

## Goal

Clone an existing wiki repository onto the user's machine so `/wiki-query` and `/wiki-sync` can use it, and tell the user the absolute path.

## Why this way

The wiki already exists and is maintained elsewhere, so the right move is to clone it, not to generate files. Authentication belongs to the user's own git setup (SSH keys, Git Credential Manager, browser OAuth); this skill never handles tokens or credentials, and when a prompt cannot run from this session it hands the command to the user.

## Done when

- `git --version` works.
- The repository is cloned and `<target>/.git` exists.
- The user was given the absolute path and told to open future sessions from that directory.

## How

1. **Check git.** Run `git --version`. If it is missing, give OS-specific install steps, then wait for the user to confirm and re-run the check:
   - Windows: https://git-scm.com/download/win, or `winget install --id Git.Git -e --source winget`. The user must open a new terminal afterwards so PATH updates.
   - macOS: `brew install git`, or `xcode-select --install`, or https://git-scm.com/download/mac.
   - Linux: the distro's package manager (`apt install git`, `dnf install git`, `pacman -S git`), or https://git-scm.com/download/linux.
2. **Ask for the repository URL** with `AskUserQuestion`: "What is the URL of the Git repository where the wiki lives? (e.g. https://github.com/org/wiki or git@github.com:org/wiki.git)", header "Wiki repository URL", free text. Accept HTTPS and SSH alike.
3. **Ask where to clone**: "Where should the wiki be cloned?", header "Clone destination", options "Current directory (default)" and "Choose a different path" (then ask for the path as free text). Let git's default folder naming apply (a `/wiki.git` URL creates `wiki/`) unless the user gave a full target path.
4. **Clone** with `git clone <url> <target>`, with no preliminary access check; the clone validates everything. On failure, read stderr:
   - Authentication problem (for example "could not read Username", "Authentication failed", "Permission denied", "403"): tell the user the clone could not authenticate because the credential flow needs an interactive prompt this session cannot show, give them `git clone <url> <target>` to run in their own terminal, and wait for them to say it finished. Then check that `<target>/.git` exists and continue.
   - Repository not found ("repository not found", "not found", "does not exist"): ask them to double-check owner, repo name and URL, and go back to step 2.
5. **Confirm** with: "Wiki cloned successfully.", the absolute path, and "To query or sync this wiki in future sessions, open your session from this directory: <absolute-path>".

## Limits

- Do not create or modify wiki content: this skill only connects, and `wiki-init` is the way to create.
- Do not ask for, store or pass tokens, passwords or keys: the user's git setup owns authentication.
- Do not retry a failed authentication on your own: the prompt cannot appear here, so retrying only repeats the failure.

## Resources

- `wiki-query` and `wiki-sync` use the cloned wiki; `wiki-init` creates one when none exists.
