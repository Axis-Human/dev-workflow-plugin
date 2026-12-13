# Fetch, validate, discover, baseline

Read this at the start of a run: validating the story, scope questions, codebase discovery and the sizing baseline.

## Step 1 — Fetch and validate the story (hard gate)

Parse `$ARGUMENTS` for `--ticket-id <id>`, `--window-days <n>` (default 180) and `--dry-run`.
No `--ticket-id` → stop and ask for one. There is no free-text input.

Fetch the story:

```
mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task {
  task_id: "<ticket-id>",
  include: ["description", "subtasks", "custom_fields", "dependencies"]
}
```

If the call fails, tell the developer the ClickUp MCP is not connected or authenticated (`/mcp`) and stop.

**1a. Type check.** The task is a user story when its title starts with `[US]` or its ClickUp task type is "User Story". Anything else: propose rejecting it and redirect:

| Input     | Redirect                                                    |
| --------- | ----------------------------------------------------------- |
| `[BUG]`   | the `bug` route through `orchestrate`, or `/implement-task` |
| `[TASK]`  | `/plan-expert --ticket-id <id>`                             |
| `[SPIKE]` | resolve the spike first; slice the story it unblocks        |
| `[IMP]`   | rewrite it as a story with `/create-task --type US`         |
| No type   | rewrite it as a story with `/create-task --type US`         |

Only continue if the developer explicitly overrides, and list the override in the final report.

**1b. Completeness check** against `${CLAUDE_PLUGIN_ROOT}/templates/clickup/us_task_template.md`:

- the user-story line names an actor, an action and a benefit
- there is a description of the problem or need
- there is at least one testable acceptance criterion
- there is a Definition of Done
- dependencies are stated (or "None")
- no `⚠ MISSING` markers remain
- the task is not closed

If anything is missing, list the gaps and ask with `AskUserQuestion`:

- "Reject and fix the story with `/create-task` first (Recommended)"
- "Continue anyway — every slice will carry an accuracy warning"

When the developer continues, add this as the first acceptance-criteria line of every slice, and
list it in the report:
`- **Given** this slice was cut from an incomplete story (<gaps>) **When** it is refined **Then** its criteria are re-checked before work starts`

**1c. Existing slices.** Collect the story's subtasks whose name starts with `[SLICE`. For each,
fetch it with `clickup_get_task` (include `description`) and note its number, its `Scope` and its
`Counterpart`. With none, continue. Otherwise decide once this run's scope is known (Step 2):

- This run is single-sided and every existing slice is single-sided on the **other** side → continue. The existing slices are counterpart candidates (Step 7), and the new slices are numbered after them (Step 8).
- Anything else (an existing full-stack slice, an existing slice on the same side, or a full-stack run) → stop and show the existing slices. Re-slicing that work needs those subtasks closed or removed first.

**1d. Readiness signal** (never blocks):

```
mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task_time_in_status { task_id: "<ticket-id>" }
```

Warn in one line when the story spent a long time in a blocked or refinement status, or moved
backwards (for example from QA back to in progress). Skip silently if the "Total time in Status"
ClickApp is off.

---

## Step 2 — Scope, feature flag and the other side's code

Read the story for each answer first. Ask only what the story leaves open, once per story, with
defaults suggested from the code (Step 3 can run first to inform the defaults):

1. **Feature flag:** "Will this work ship behind a feature flag? If so, what is the flag called?" Never infer the answer silently.
2. **Scope:** "Is this work full-stack, frontend only, or backend only?"
   - Full-stack is the default: one slice carries the whole flow.
   - Frontend only or backend only is right when the work genuinely touches one side, or when the developer chooses it (for example, a UI-only update first, or a team that owns one side).
   - If the developer picks one side but this repository clearly contains both, ask once more with a one-line note. Don't block.

Every slice inherits these answers. The developer can change any single slice in the preview (Step 9).

If Step 1c found existing slices, apply its rule now that the scope is known.

**The other side's code is never guessed.** Whenever a slice needs code that is not in the
current working directory (the backend for a frontend slice, the frontend for a backend slice,
or a full-stack story spread over two repositories), ask for the **full absolute path** unless
the developer already gave it. Check the path exists and contains code before reading it. Read
it; never change it. Reading outside the working directory may trigger a permission prompt; the
developer can run `/add-dir <path>` to allow it for the session.

---

## Step 3 — Codebase discovery (stack-agnostic)

1. Read `AGENTS.md`, `WIKI.md` and `DESIGN.md` at the project root when present. If none exist, suggest `/init-project` and continue from the manifests and the code.
2. **Domain boundary.** Decide what "end to end" means here: a product team slices to a UI the user observes; a service team slices to an API contract its consumers observe. State which applies.
3. **Feature-flag mechanism.** Find how the project gates unreleased behaviour (config, a flag service, environment switches) and how code reads a flag. Record "none found" if there is none.
4. **Contracts.** For every touchpoint in the story, find the existing operation, endpoint, event or schema it would use or extend, in both repositories when there are two.
5. **Design inputs.** Treat links, screenshots and documents attached to the story as part of the spec. List every state they show (empty, loading, error, populated, read-only, desktop, mobile).
6. **Validation commands.** Note the project's own lint, type-check and test commands for the technical prompt.

---

## Step 4 — Sizing baseline (never blocks slicing)

Two sources, both read-only. Say in one line which ones you used.

**4a. ClickUp time-in-status.** From the story's task, take its folder ID (or its list ID when it has no folder). Fetch tasks closed inside the window:

```
mcp__plugin_axis-human-ai-toolbox_clickup__clickup_filter_tasks {
  folder_ids: ["<folder id>"],      // or list_ids: ["<list id>"]
  include_closed: true,
  date_closed_from: "<today minus window, YYYY-MM-DD>",
  subtasks: true,
  order_by: "updated"
}
```

Follow `has_more` / `next_page` until done, keep tasks that have a closed date, and take the 50
most recently closed. Fetch their history in one call:

```
mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_bulk_tasks_time_in_status { task_ids: ["<id>", …] }
```

Map every status name in the response to one of **Backlog, Active, Review, QA, Done**. Propose the
mapping from the names, then confirm it once with `AskUserQuestion`. Never guess silently:
ClickUp's own status types don't match these categories (it can mark "ready for qa" as done).

If the ClickApp is off or fewer than 5 tasks come back, skip 4a and say so in one line.

**4b. Run the baseline script** from the project root. Pass the time-in-status response exactly
as returned, and add `--repo-dir` once per repository involved:

```bash
STATUS_MAP=$(cat <<'MAP'
<confirmed mapping as JSON, e.g. {"to do's": "Backlog", "in progress": "Active"}>
MAP
)
node "${CLAUDE_PLUGIN_ROOT}/skills/vertical-slice/scripts/slice-baseline.mjs" \
  --window-days <n> --repo-dir "<repo path>" \
  --status-map "$STATUS_MAP" --time-in-status - <<'JSON'
<bulk time-in-status response>
JSON
```

Always pass the mapping through the `MAP` heredoc as shown: status names can contain quotes or
apostrophes (`to do's`), which break an inline quoted argument. Without time-in-status data, leave
out `STATUS_MAP`, `--status-map` and `--time-in-status`. If `node` is not
available, say so in one line and use the default limits.

**Reading the output:**

- The delivery table (merged PRs, or git merge commits when `gh` is unavailable) shows how big and how fast past changes were, per change type. Use the story's change type row (usually `feat`) to judge confidence and to spot a team whose typical change is already over the limits. A team whose typical PR is 40 files still slices to ≤24.
- The open-at-once table checks the 1 + 2 rule (Step 6). It stays in chat.
- The time-in-status table gives the **typical review + QA wait**. Each slice's expected lead time is 2 working days plus that wait.
- When waiting time is larger than working time, prefer fewer slices in the merge pass: every extra slice waits in the review and QA queue again.
- A "No … baseline" line means use the defaults: ≤2 working days, ≤24 files, at most 3 open per developer.

---
