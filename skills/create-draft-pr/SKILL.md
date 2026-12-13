---
name: create-draft-pr
description: Use when finished work on a branch needs a pull request. Opens a draft PR filled from the project's own PR template (or the agency default) using only git context, so reviewers get a complete description without manual writing.
argument-hint: [--base <branch>] [--ticket-id <id>] [--auto]
allowed-tools: Bash AskUserQuestion mcp__github__create_pull_request mcp__github__list_branches
effort: low
---

# create-draft-pr

## Goal

Open a reviewer-ready draft PR whose title and every template section are derived from the git context (diff, commits, branch name, CODEOWNERS), so the client can review without asking what the change is. `--auto`, or being called by another skill, skips every confirmation.

## Why this way

- A draft PR lets the team look at the change early without anyone merging it by accident.
- Using the project's own template keeps the PR consistent with what the client's repo expects; the agency default is the fallback.
- Deriving content from the diff avoids invented claims: a section with no evidence is marked `<!-- TBD -->`, not guessed.

## How to get there

1. **Context**: current branch, `origin` owner/repo, `git config user.email`, remote branches, last commits, and (once the base is known) the diff, its file list and stat. Uncommitted changes are not in the PR; mention it unless `--auto`.
2. **Base branch**: use `--base` as given. Otherwise pick the first existing of `main`, `master`, `develop`, `staging`, a `release/*`, or the most recently committed remote branch; outside `--auto`, confirm when the pick is not `main`/`master`. Stop when the current branch is the base.
3. **Title**: drop the type prefix (`feat/`, `fix/`, `chore/`, `refactor/`, `docs/`, `hotfix/`) and any ticket/sprint prefix, turn hyphens into spaces, Title Case it, prepend `[Feature]`, `[Fix]`, `[Refactor]`, `[Docs]`, `[Chore]` or `[Hotfix]`, and append `(TICKET-ID)` when known. Example: `feat/CU-123-user-auth` becomes `[Feature] User auth (CU-123)`.
4. **Template**: use the first that exists as the skeleton, without adding or removing sections: `templates/pull_request_template.md` or `.github/pull_request_template.md` in the project, then `<skill dir>/../../templates/pull_request_template.md` (the agency default shipped with the plugin; `<skill dir>` is this skill's own directory, not the working directory). If neither can be read, say so and stop rather than inventing a structure.
5. **Fill each section from evidence**:
   - Description: 2-4 bullets on why and what, each starting with add/update/fix/refactor/delete, naming real functions, components or routes.
   - Module: `M{N}` and `S{N}` from branch or commits (`M1`, `migration-1`, `S12`, `sprint-12`), else `<!-- TBD -->`.
   - Shared Code Impact: list changed files under `shared/`, `core/`, `common/`, `lib/`, `utils/`, `helpers/`, `hooks/`, `composables/`, `services/`, `types/`, `constants/`; `Team notified of shared code changes?: No`.
   - FYI: GitHub handles from `CODEOWNERS` for changed files plus contributor emails from `git log <BASE>...HEAD --format="%ae" -- <files>`, deduplicated, without the current author; otherwise "No additional stakeholders identified."
   - Screenshots: when changed files touch UI (`pages/`, `views/`, `routes/`, `screens/`, `app/`, `src/app/`, or `.vue`/`.svelte`/`Page.`/`View.`/`Screen.`/`Layout.`), list the affected routes and note screenshots go in `.github/evidence/<filename>.png`; otherwise "No UI changes in this PR."
   - Testing: Breaking changes = Yes when the diff or commits show removed API params/responses, changed shared signatures, dropped DB columns, or `BREAKING CHANGE:`/`!`; set manual testing and unit tests from the diff; add steps only when a reviewer needs them.
   - Release Readiness: `Ready for release: Yes` and `Needs additional work: No` unless gaps are known.
   - A ticket ID with no dedicated template field still appears through the title.
6. **Confirm** (skip in `--auto`): show title and body, ask whether to create it, apply corrections.
7. **Create**: `gh pr create --title "<title>" --body "<body>" --base "<BASE>" --head "<branch>" --draft`. If that fails, use the GitHub MCP `create_pull_request` with `draft: true`. If both fail, report both errors and stop.
8. **Report**: title, URL, base and head branches, files changed, and the method used (gh CLI or MCP fallback). Keep `PR_URL`/`PR_NUMBER` available to the calling skill.

## Done when

- The body passed `check-pr.mjs` against the template used, and every reported difference was fixed, before the PR was created.
- A draft PR exists against the right base with the template filled from git context.
- The report gives its URL.

## Limits

- Always create the PR as a draft: the client decides when a change is ready for review.
- Never invent module, sprint, stakeholder or test claims: unsupported content misleads reviewers, so mark it `<!-- TBD -->`.
- Never add or remove template sections: the repo's template is the contract with its reviewers.
- Never create a PR from the base branch itself: there is nothing to review.

## Resources

- `templates/pull_request_template.md` in the plugin: the agency default.
- `scripts/check-pr.mjs`: checks the body against the template used (sections in order and non-empty, template fields answered, no placeholders or leftover guidance). Pipe the body in and pass the template path: `node "${CLAUDE_PLUGIN_ROOT}/skills/create-draft-pr/scripts/check-pr.mjs" --template <template path> - <<'EOF' … EOF`. It prints `PASS` or one difference per line.
- Called by: implement-task, bug-fix, quick-task, refactor, implement.
