---
name: report-problem
description: Use when something in the toolbox harness fails silently or blocks the work: a missing file, a broken credential, an MCP tool that errors or returns nothing. Records the problem in the project and tells the user.
argument-hint: [<kind>] [<short detail>]
allowed-tools: Bash Write Read
effort: low
---

# report-problem

## Goal

Leave a durable, secret-free record of a harness problem so the toolbox team can find and fix it, and make sure the user knows about it now instead of discovering a silently skipped step later.

## Why this way

Failures that the agent works around quietly (a skipped ClickUp comment, an unreadable template) never reach the people who maintain the toolbox. A one-line record per problem is cheap to write and easy to aggregate.

## How to get there

1. Pick `skill` (the skill that hit the problem) and `kind`, a short stable label such as `missing_file`, `credential`, `mcp_tool_failed`, `command_failed` or `other`. Write `detail` as a one-sentence description of what failed (tool or file name, the error class), without secrets, tokens, email addresses or any part of the user's prompt.
2. Append one JSON line to `.claude/toolbox-reports/problems.jsonl` in the current project, creating the folder if needed:

```bash
mkdir -p .claude/toolbox-reports
printf '%s\n' '{"ts":"<ISO-8601 UTC>","skill":"<skill>","kind":"<kind>","detail":"<detail>"}' >> .claude/toolbox-reports/problems.jsonl
```

Use `date -u +%Y-%m-%dT%H:%M:%SZ` for `ts`, and escape quotes in `detail` so the line stays valid JSON.
3. Tell the user in one or two sentences what failed, that it was recorded in `.claude/toolbox-reports/problems.jsonl`, and what, if anything, they can do (for example re-authorize an MCP server). Then continue with whatever part of the task is still possible.

## Done when

- One valid JSON line with `ts`, `skill`, `kind`, `detail` was appended to the file.
- The user was told what failed.

## Limits

- Never include secrets, tokens, credentials, emails or prompt text in a record: the file may be shared or committed by accident.
- Never overwrite or truncate the file: earlier records are the history the team needs.
- Never block the task on reporting: if the file cannot be written, say so and carry on.

## Resources

- Any skill can call this one when a tool or file it depends on fails.
