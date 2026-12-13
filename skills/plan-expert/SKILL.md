---
name: plan-expert
description: Use when a task or feature has to be broken into ordered, implementation-ready subtasks before coding, from a ClickUp ticket ID or a free-form description. Verifies what exists in the codebase, drafts the plan, and after confirmation writes the subtasks to ClickUp or a local task list.
argument-hint: [--ticket-id <id>] [--description "<text>"]
allowed-tools: Read Grep Glob Bash AskUserQuestion Skill mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_workspace_hierarchy TaskCreate TaskUpdate
effort: medium
---

# plan-expert

## Goal

Decompose a task into 4-10 ordered subtasks detailed enough that any engineer can pick one up and implement it independently, so implementation starts without further questions.

## Why this way

- A plan that assumes layers the repo does not have (a backend in a frontend-only app, say) sends engineers to do impossible work, so the plan is grounded in what the code actually contains.
- One template for every subtask means implementers and reviewers always find the same sections in the same place.
- Writing to ClickUp is visible to the whole team, so the user confirms the plan first.

## How to get there

**Input**: a ticket ID (fetch it with the ClickUp get_task tool; note its description, status, assignees and existing subtasks to avoid duplicates), a description, or both (the description narrows or overrides the ticket). With neither, ask what to plan. If a ticket cannot be fetched, say so and stop. If the ticket is closed or done, ask before adding subtasks.

**Ground the plan in the repo**: read `AGENTS.md`, `DESIGN.md` and `WIKI.md` when present (or use the wiki-query skill), then inspect the structure to learn project type, stack and which layers exist (UI, API, database, auth, infrastructure, ...). Work in layers that do not exist here is flagged and left out of the subtasks:

> Out of codebase scope: `<work>` requires a `<layer>` that does not exist in this repository and must be planned separately.

**Decompose**: state the goal in one sentence (what is true when done). Include only the concerns that apply (backend/API, frontend/UI, database, auth, integrations, testing, infrastructure, documentation, security, performance). Order subtasks from foundational to dependent (data, logic, API, UI, tests, docs). Each has a clear imperative title with a single concern, is completable by one engineer, and fits the codebase scope. If the task is bigger than about 10 subtasks, say it should be split into separate tickets. Ambiguous details are written as `Clarify: <question>` instead of invented.

**Template** (all eight sections in every subtask, `N/A` when nothing applies):

```
## Plan: <title>
**Goal:** <one sentence>   **Scope:** <concern areas>   **Subtasks:** <count>

### Subtask N — <imperative title>
#### Context
#### What to implement
#### Where            (file paths, modules, layers)
#### Acceptance criteria   (checkbox list, verifiable without asking)
#### Out of scope
#### Depends on       ("Subtask N — title" or "None")
#### Technical notes  (edge cases, gotchas, prior art)
#### Definition of done
- [ ] Implementation satisfies all acceptance criteria above
- [ ] Relevant unit or integration tests written and passing
- [ ] No new lint, type, or build errors introduced
- [ ] Code reviewed and approved by at least one teammate
- [ ] Any new public API or behavior is documented
```

Present the plan, ask whether it looks right and whether to create the subtasks, and wait.

**Write after confirmation**:
- With a ticket: create each subtask in order with the ClickUp create_task tool in the parent's list, `parent` set to the ticket, `description` the full rendered template.
- With a description only: use the create-task skill to create the parent ticket (it classifies the input, applies the template, asks which list), then create the subtasks under it the same way.
- If the user declines ClickUp: create local tasks with TaskCreate and tell them they are session-local; `/create-task` followed by `/plan-expert --ticket-id <id>` persists them.

## Done when

- The user confirmed the plan.
- Every subtask has all eight sections and sits in scope for this repo.
- Subtasks exist in ClickUp under the parent (or locally if declined), and the report lists each with its id and the parent ticket URL.

## Limits

- Never write subtasks before the user confirms: ClickUp changes are visible to the team.
- Never plan work for layers absent from the repo: it cannot be done here.
- Never write implementation code: this skill plans only.
- Never omit a template section in ClickUp or locally: a subtask missing sections is not independently executable.
- Never duplicate subtasks that already exist or are marked done on the ticket.

## Resources

- Skills: create-task (parent ticket for description-only input), wiki-query (documented architecture), implement-task (consumes the plan), report-problem (ClickUp or MCP failure).
