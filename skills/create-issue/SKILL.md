---
name: create-issue
description: Use when someone reports a bug or issue that needs to be documented as an actionable ticket, created in ClickUp and mirrored as a GitHub issue using the issue template.
argument-hint: [--title "<issue title>" | --description "<initial issue description>"]
allowed-tools: Bash AskUserQuestion mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_workspace_hierarchy mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task mcp__github__issue_write
effort: medium
---

# create-issue

## Goal

Gather what is needed to document an issue per the issue template, create a matching ClickUp ticket, then a GitHub issue that links to it, so every issue is actionable and ready for development.

## Why this way

- An issue without unambiguous reproduction steps cannot be picked up; most of the questioning goes there.
- A few grouped questions at a time keep the conversation light for the reporter.
- The GitHub issue is created after ClickUp so it can carry the ClickUp link, keeping both trackers connected.

## Done when

- The issue covers the template sections: Expected Behavior, Current Behavior, Steps to Reproduce (numbered, unambiguous), Context (Environment: what the user was trying to do, OS, browser, version), and optionally Possible Solution.
- The template was loaded from the first that exists: the project's `.github/ISSUE_TEMPLATE/` or `templates/issue_template.md`, then `<skill dir>/../../templates/issue_template.md` (the agency default, resolved against this skill's directory).
- The GitHub issue body (the synthesized text plus the ClickUp footer below) passed `check-issue.mjs` against the loaded template, and every reported difference was fixed, before any ticket was created.
- The user confirmed the synthesized text, which follows this shape:

```markdown
# [Issue Title]

## Expected Behavior
## Current Behavior
## Steps to Reproduce
1. <step>
## Context (Environment)
## Possible Solution
```

- A ClickUp task exists in a list the user picked (via `clickup_get_workspace_hierarchy`; skipped if already known) with name = issue title and the full spec as description; its `url` was extracted.
- A GitHub issue exists, created with `mcp__github__issue_write` (`method: "create"`, `OWNER`/`REPO` parsed from `git remote get-url origin`), with the full spec as body plus a footer `---\n**ClickUp Task:** <task url>`.
- The final message gives:

```markdown
Issue successfully created!
**ClickUp Task:** <task url>
**GitHub Issue:** <github issue url>
```

## Limits

- If neither template location can be read, stop and say so rather than improvising a structure.
- If the GitHub issue creation fails, tell the user and ask whether to retry or finish early; the ClickUp task already exists, so a blind retry could duplicate work elsewhere.
- Ask one or a few grouped `AskUserQuestion` calls at a time; start with `--title`/`--description` if given, else ask "What issue or bug are you reporting? Please provide a brief summary or title to start."

## Resources

- `templates/issue_template.md` (plugin root) and the project's issue templates.
- Skill `create-task` for non-bug tickets.
- `scripts/check-issue.mjs`: checks the body against the template that was loaded (sections in order and non-empty, numbered steps, no placeholders, ClickUp footer). Pipe the body in and pass the template path: `node "${CLAUDE_PLUGIN_ROOT}/skills/create-issue/scripts/check-issue.mjs" --template <template path> - <<'EOF' … EOF`. It prints `PASS` or one difference per line.
