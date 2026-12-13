# Classification and template lookup

## Input

`--input "<text>"` is the raw description; `--type` forces a type and skips classification. With neither, ask (header "Create Task"): "Describe the task, bug, or idea you want to capture. You can paste a client message, a rough note, or a voice transcription; I'll handle the formatting."

## Types

| Type | When |
| --- | --- |
| `[US]` | New feature or capability from a user's perspective; what the user wants to achieve. |
| `[BUG]` | Something broken, unexpected or erroring. |
| `[IMP]` | Improvement, change or redesign of an existing feature; not new, not a bug. |
| `[TASK]` | Internal technical work: refactor, infrastructure, tooling, migration, configuration. No user story. Titled by area: `[FE]`, `[BE]` or `[DevOps]`. |
| `[SPIKE]` | Investigation needed before committing to implementation; centers on a specific question. |

When ambiguous (e.g. IMP vs US), state the choice and reason in one line, such as "I'm classifying this as `[IMP]` because it modifies an existing feature rather than introducing new functionality."

## Template lookup

Use the first that exists, verbatim as the skeleton (no invented or removed sections):

1. `templates/clickup/<type>_task_template.md` in the project being worked on (a repo's own template wins).
2. `https://raw.githubusercontent.com/Axis-Human/dev-workflow-plugin/main/templates/clickup/<type>_task_template.md`

| Type | File |
| --- | --- |
| `[US]` | `us_task_template.md` |
| `[BUG]` | `bug_task_template.md` |
| `[IMP]` | `imp_task_template.md` |
| `[TASK]` | `task_task_template.md` |
| `[SPIKE]` | `spike_task_template.md` |

## Target list and creation

Fetch `mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_workspace_hierarchy`, show spaces and lists readably and ask "Which ClickUp list should I create this ticket in?" (skip if the user already named a list or id).

```
mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task {
  list_id: "<selected list id>", name: "<ticket title>",
  description: "<full ticket body in markdown, all sections>"
}
```

Take the `url` from the response. Confirmation prompt before creating: "Here is the ticket I'm going to create in ClickUp. Does this look correct? Let me know if you'd like any changes before I create it."
