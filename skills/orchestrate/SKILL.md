---
name: orchestrate
description: Use when the user asks for engineering work in a project (build, fix, refactor or ship something, often with a ClickUp ticket) and it is not yet clear which workflow applies. Sets up project context, the branch and the ticket, then picks the right skill.
argument-hint: '<task description or ticket ID>'
allowed-tools: Skill Bash Read AskUserQuestion mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_workspace_hierarchy
effort: medium
---

# orchestrate

## Goal

Start engineering work from solid ground: the agent knows the project's rules, is on a proper branch, has read the ticket, and uses the skill that fits the request. The result is a change ready for the client to review as a draft PR.

## Why this way

- Questions, explanations, lookups and one-line edits need no workflow; answering directly is faster and cheaper than a plan, tests and a PR.
- Project rules live in the client's repo (`AGENTS.md`, `CLAUDE.md`, `DESIGN.md`, `WIKI.md`), so reading them first keeps every later step stack-correct without hardcoding anything.
- Branching before editing keeps the default branch clean and the PR scoped.

## How to get there

1. **Project context**: read whichever of `AGENTS.md`, `CLAUDE.md` and `DESIGN.md` exist at the project root; they are the authority for stack, conventions and commands. If `WIKI.md` (or `wiki/WIKI.md`) is missing and wiki knowledge would help, use the wiki-init skill; for documented knowledge use wiki-query. Do not create or edit `AGENTS.md` here; init-project does that on request.
2. **Ticket**: when a ClickUp ID (`CU-xxx`) is mentioned, fetch it with the ClickUp get_task tool. If the intent is still unclear, ask one clarifying question.
3. **Branch**: for code changes, create `<type>/<ticket-or-slug>` from the default branch (kebab-case slug) before editing.
4. **Pick the skill by the situation**:
   - Broken behavior, error or regression: bug-fix.
   - Well-defined task, often with a ticket: quick-task (plan, tests, code, review, draft PR).
   - A plan or detailed spec already exists: implement.
   - Restructuring with unchanged behavior: refactor.
   - Unclear scope or a vague idea: feature-discovery, or plan-expert once the scope is known.
   - Review of existing changes: code-review. Accessibility check: a11y-auditor. Design system setup: design-system-setup. Wiki questions: wiki-query.
   - Noise cleanup on changes already written: unslop.
5. **Last edit**: whatever the route, a change to code or tests, or to the docs that describe them, ends with the unslop skill before its commit or PR. The skills above that write code already run it; run it here when the change was made without one of them.
6. **Older toolbox versions** left a `.claude/workflows/` folder in some projects. Delete it only when it contains exactly `quick-task.js`, `implement.js`, `refactor.js` and `bug-fix.js` and nothing else, and ask the user before deleting.

## Done when

- Project context was read (or its absence noted), the branch exists for code changes, and the chosen skill ran or the request was answered directly.
- Any change to code or tests, or to the docs that describe them, went through unslop before its commit or PR.

## Limits

- Never write implementation code in this skill: the chosen skill does it with its own checks.
- Never merge to any branch or approve reviews: those are the human reviewer's decisions.
- Never guess feature requirements: unclear scope goes to discovery or a question.
- Never copy scripts or workflow files into the client's repo: the plugin does not need them there and they go stale.
- Never delete `.claude/workflows/` without the user's answer: it may hold the client's own files.

## Resources

- Skills: bug-fix, quick-task, implement, refactor, plan-expert, implement-task, tests-first, code-review, unslop, create-draft-pr, wiki-query, wiki-init, report-problem.
