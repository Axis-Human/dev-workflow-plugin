# Format and step detail

## Fetching context

Ask for the user story or destination in plain chat (not `AskUserQuestion`, whose picker has no text field), ending the turn with exactly:

- Story: "[<task title>](<task url>) is not a user story. Paste the link (or id) of its user story to continue, or reply **no user story**." Validate the reply as for `--ticket-id`; ask again on an invalid reply; never pick a story yourself, not even the parent. On "no user story": "Test cases need the user story for context. Create it with `/create-task --type US`, then run `/test-case-generation` again."
- Destination: "Where should I create the Test Plan? Paste the link (or id) of an existing **Test Scenario**, an existing **Test Plan** (to add the cases to it), or a **ClickUp list**."

Task types: find the workspace id (the number in `/t/<workspace>/<id>` links, or `clickup_get_workspace_hierarchy`). Call `clickup_get_operators` once with `model_operators: ["task_type.list"]`, then `clickup_execute_operator { model: "task_type", operator: "list", parameters: { workspace_id: <id> }, query: "task_types[*].name" }`. Match names case-insensitively and use the stored name when creating. If missing: "This workspace has no `<missing types>` task type. Create them in ClickUp (Settings → Task Types), then run `/test-case-generation` again."

## Analysis

Read from the task first, the story second: acceptance criteria, described behaviour, business rules, validations; states in attached designs (empty, loading, error, populated, disabled, read-only, desktop, tablet, mobile); roles and permissions; data limits, formats, boundaries; regressions the task could cause. **Area** is where the case runs, as the product names it (page, module, app, tool such as `Storybook`); one name per surface across the plan.

## Preview format (nothing before the heading)

```
## Test Plan: <plan name>

Source <requirement|story|slice|task|bug>: [<task title>](https://app.clickup.com/t/<task id>)
User story: [<story title>](https://app.clickup.com/t/<story id>)

### TC01 - <Area> - Verify <observable behaviour>

#### Preconditions

- <state, data or access needed before step 1>

#### Steps

1. <one action>
2. Observe: <what to look at>

#### Expected Result

<the observable outcome that passes the case>
```

- `<plan name>` is the task title until the destination is known; plan naming below renames it.
- `Source` uses `slice` for `[SLICE…]`, `bug` for `[BUG]`, `story` when the task is the story, `task` otherwise.
- One behaviour per TC; titles start with `Verify`. Steps are single actions numbered from 1 with concrete values in backticks; `Observe: …` steps point at what the expected result checks. Expected results are observable ("works correctly" does not qualify).
- TCs are `TC01`, `TC02`, … or from the next free number.

Validate: `node "${CLAUDE_PLUGIN_ROOT}/skills/test-case-generation/scripts/check-test-cases.mjs" --start <n> - <<'PREVIEW'` then the preview. `PASS` keeps it; `FAIL` means fix every listed difference and re-check; do not show an unchecked preview. If `node` is unavailable, check by hand and say so. Confirmation is requested once, at the dry-run.

## Destination

Reply (or `--target`) is classified: a task link or an id with a letter is validated, fetched and its task type used; anything else (including digits-only) is checked with `--list "<reply>"` (`PASS <list id>` means list; `FAIL` means ask again).

- **Test Scenario**: the new Test Plan is its subtask.
- **List**: `clickup_filter_tasks` with `list_ids`, `subtasks: false`, `include_closed: true` (all pages). Shortlist names sharing the story's key words, confirm each with `clickup_get_task` (`include: ["description"]`): it is the scenario if its type is `Test Scenario` and its description links the story id. Not found: propose creating `Test Scenario` `<story title>` and include it in the dry-run.
- **Test Plan**: no new plan; TCs become its subtasks. Fetch with `include: ["subtasks"]`, drop generated TCs covering the same behaviour as an existing `TCNN` (list as "Already covered"), renumber the rest from the next free number and re-check with `--start <next>`.
- Anything else: say what it is and ask again.

New Test Scenario description (second paragraph only if the story has subtasks named `[SLICE…`, listing every slice ordered by the `[SLICE <n>/<N>]` number, labelled `Slice <n>`, separated by `, `, ending with `.`):

```
Source requirement: [<story title>](https://app.clickup.com/t/<story id>)

Vertical slices: [Slice 1](https://app.clickup.com/t/<id>), [Slice 2](https://app.clickup.com/t/<id>), …
```

Plan naming: read up to 5 existing `Test Plan` names (the scenario's subtasks first, then those of 1-2 other scenarios in the list), infer the convention (e.g. `<story title> - Slice <n>: <short summary>`) and apply it; no plans or no clear pattern means the task title. Update the `## Test Plan:` line, re-check, and state in the dry-run which convention and plan it came from.

## Dry-run

Get payloads: `... check-test-cases.mjs --start <n> --json - <<'PREVIEW'`. Show in your own message, in order:

1. Inputs: task and story links, destination, Test Plan ("new: <name>" or link), naming source.
2. Coverage: table `Acceptance criterion | TCs`; criteria that cannot be tested say why.
3. Ledger: table `# | Task type | Name | Parent` in creation order.
4. Every TC in full as validated.
5. Already covered (or "none") and Open questions.

Approval: `AskUserQuestion` "Create these <N> tasks in ClickUp?" with "Create them in ClickUp (Recommended)", "Change a TC first" (apply, re-check, show again) and "Cancel".

## Creation

Each with `clickup_create_task` in the destination's `list_id`; `task_type` takes the type name (not the numeric `custom_item_id`):

1. New Test Scenario: `task_type: "Test Scenario"`, `markdown_description` as above.
2. New Test Plan: `task_type: "Test Plan"`, `parent: <scenario id>`, `name` and `markdown_description` from JSON `plan`.
3. Each TC: `task_type: "Test Case"`, `parent: <plan id>`, `name` and `markdown_description` from JSON `cases`, copied exactly.

Check the type of the Scenario, Plan and first TC individually (response, or `clickup_get_task` since the MCP returns only id and url); after all TCs, one `clickup_get_task` on the plan with `include: ["subtasks"]` shows every TC's type.

## Report

```
## Test Plan created

Task:       [<task title>](https://app.clickup.com/t/<id>)
User story: [<story title>](https://app.clickup.com/t/<id>)
Test Plan:  [<plan name>](<url>)
Test Cases: <N> created (TCxx–TCyy) · <M> already covered
Coverage:   <K>/<total> acceptance criteria
```
