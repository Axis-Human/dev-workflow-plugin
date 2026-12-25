# Render, preview, create, report

Read this once the slices are cut: rendering and checking each slice, the preview, ClickUp creation and the final report.

## Step 8 — Render and check every slice

For each slice, fill the template top to bottom:

- **Title:** `# [SLICE <n>/<N>] <imperative title naming the user-facing flow>`. In ClickUp the task name is this line without the leading `# `.
- **Numbering with existing slices:** with E existing slices (Step 1c) and K new ones, the new slices are numbered E+1 … E+K, and N is E+K.
- Keep every heading, label and fixed line exactly as in the template, in the same order.
- Replace each `{…}` placeholder with one of its listed options, or with content where it describes content. Never leave a placeholder.
- A field that doesn't apply gets its `N/A` / `None` option. Never drop a field.
- **Technical details:** keep both `### Frontend` and `### Backend` for a full-stack slice; keep only the slice's own block for a single-sided slice.
- **Estimate** is always filled by you from the baseline: `Active days` stays the fixed hard limit; `Expected lead time` is 2 plus the typical review + QA wait (or 2 when there is no time-in-status data); `Baseline` names the source and sample size, or `defaults: <reason>`.
- **Technical prompt:** a complete, self-contained instruction someone can paste into a planning skill or straight into an agent. Fill every line from the evidence you gathered: exact target files, the existing components, modules or services to reuse, the tests that prove each criterion, and the project's own validation commands. Keep only the `Frontend:` or `Backend:` lines that match the slice's scope.

Check each rendered slice before showing it to anyone:

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/vertical-slice/scripts/check-slice.mjs" \
  --template "${CLAUDE_PLUGIN_ROOT}/templates/clickup/vertical_slice_template.md" \
  --n <n> --total <N> - <<'SLICE'
<rendered slice>
SLICE
```

`PASS` → continue. `FAIL` → fix every listed difference, re-render and re-check. No `PASS` line, even
with exit code 0 → the check did not run: treat it as a failure. Never show or create a slice that has
not passed. If `node` is unavailable, check the structure by hand against the
template, say so in the report, and do not create anything in ClickUp without the developer's
explicit go-ahead.

---

## Step 9 — Preview and confirm

Show, in order:

1. The baseline summary (one or two lines) and the confirmed scope and flag answers.
2. The Requirement Inventory with every row covered.
3. The Slice Ledger.
4. Every rendered slice in full.
5. The line changes for every earlier slice (Step 7), slice by slice. New slice IDs appear as `<ID of SLICE n>` until they exist.

Then ask with `AskUserQuestion`:

- "Create these slices as subtasks on <story ID> (Recommended)"
- "Change a slice first" — apply the change, re-render, re-check, preview again
- "Keep them local" — create local tasks with `TaskCreate` instead, one per slice, in order

When there are earlier slices to change, also ask: "Update the earlier slices as shown
(Recommended)" or "Leave them — list the edits for me to make by hand".

**`--dry-run`:** stop after the preview. Also print, for each slice, the exact `clickup_create_task`,
`clickup_add_task_link` and `clickup_update_task` calls that would be sent. Nothing is written — not to ClickUp, not to
local tasks.

---

## Step 10 — Create the subtasks

Create the slices in order, 1 → N, so they list top to bottom in implementation order:

```
mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task {
  list_id: "<the story's list id>",
  parent: "<ticket-id>",
  name: "[SLICE <n>/<N>] <title>",
  markdown_description: "<the rendered slice from '## Slice' to the end of the technical prompt>"
}
```

After creating each one:

1. For a found counterpart, link the two tasks (non-blocking: either side can ship first behind a flag):
   ```
   mcp__plugin_axis-human-ai-toolbox_clickup__clickup_add_task_link { task_id: "<new slice id>", links_to: "<counterpart id>" }
   ```
2. Read the task back with `clickup_get_task`. Its plain-text content must not contain the literal text `## Definition of Done` or `**Scope:**`. Both come only from the template, never from code blocks, so finding either means the markdown was not rendered. If it does, report that the slice's formatting did not render and stop creating further slices.

**Then update the earlier slices**, only if the developer chose to in Step 9. For each one:

1. Fetch it again with `clickup_get_task` (include `description`), so edits people made since Step 1 are kept.
2. Change only the confirmed lines, filling in the new slice IDs.
3. Put `# <new task name>` on top and run `check-slice.mjs` on the result with its `--n` and the new `--total`. On `FAIL`, don't write it: list its edits in the report instead.
4. Write it back:
   ```
   mcp__plugin_axis-human-ai-toolbox_clickup__clickup_update_task {
     task_id: "<earlier slice id>",
     name: "[SLICE <n>/<new N>] <title>",
     markdown_description: "<updated description, from '## Slice' to the end>"
   }
   ```

Never create or change a slice the developer has not confirmed in Step 9.

---

## Step 11 — Report

```
## Slices created for <story ID>

✅ [SLICE 1/N] <title> — <url>
✅ [SLICE 2/N] <title> — <url>

Baseline: <source and sample, or defaults>
Missing counterparts: <slice → the side still to be created, or "none">
Earlier slices updated: <IDs, or "none">
Edits still to make by hand: <slice → exact line changes, or "none">
Contract points awaiting confirmation: <slice: A1, A2 → confirmer, or "none">
QA rule: a slice that is half of full-stack work goes to QA only when its counterpart is complete.

Next, per slice:
- /plan-expert --ticket-id <slice id> for a file-level breakdown, or
- /implement-task --ticket-id <slice id> to build it, or
- paste the slice's technical prompt into an agent session.
```

End with the final Slice Ledger.
