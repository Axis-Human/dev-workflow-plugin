# Multi-subtask implementation

Use when the ticket has a non-empty `subtasks` list. The parent ticket is only a container; implement its subtasks.

## Branch structure

1. Infer the base branch (`main` → `master` → `develop` → `staging`, from the remote). Call it `BASE_BRANCH`.
2. Create the parent branch from it: `feat/CU-<parent-id>-<slug-of-parent-name>`.
3. Subtask 1 branches from the parent branch. Subtask N branches from subtask N-1's branch.

## Order

Fetch every subtask in full and keep the ClickUp order. Before starting, show the user the list with the branch each one starts from and ask whether the order is right. Wait for the answer.

For each subtask in order: create its branch from the previous one, implement and verify it as a single task, commit, and open its PR with `--base` set to the previous branch. Do not start subtask N+1 until subtask N has a committed branch and an open PR.

## Final report

```
## Parent Task Implementation Complete
**Parent:** <name> (CU-<id>)   **Base branch:** <BASE_BRANCH>   **Parent branch:** <branch>

| # | Subtask | Branch | PR |
|---|---------|--------|----|

### Merge order
Merge PRs in the listed order; each targets the previous branch, so merging out of order produces wrong diffs.

### Known gaps or follow-up
```
