---
name: bug-fix
description: Use when something that used to work is broken (an error, wrong output or regression) and needs a minimal, proven patch delivered as a draft PR. Reproduces with a failing test, fixes the root cause, keeps the suite green and explains the cause in the PR.
argument-hint: [--ticket-id <id>] [--description "<bug and steps to reproduce>"]
allowed-tools: Read Grep Glob Write Edit Bash AskUserQuestion Skill mcp__plugin_axis-human-ai-toolbox_clickup__clickup_get_task TaskCreate TaskUpdate
effort: medium
---

# bug-fix

## Goal

Deliver the smallest change that removes the reported bug, proven by a test that failed before the fix and passes after it, with the full suite still green and a draft PR that states the root cause. The client gets a patch they can trust and a regression test that stays.

## Why this way

- A failing test first proves the bug is understood and gives the fix a pass/fail target; a fix without it may fix a different bug.
- Naming the root cause before editing prevents patching symptoms.
- A minimal diff is easy to review and unlikely to cause new bugs; renames and cleanups hide the real change and widen the blast radius.
- One review at the end, over the whole patch, catches what the author missed without slowing each step.

## How to get there

- **Understand the report**: read the ticket (ClickUp get_task) or the description, steps to reproduce and the affected endpoint, function or component. Ask when the steps are ambiguous. Read `AGENTS.md` for test and build commands; use wiki-query for documented behavior of the module.
- **Reproduce**: look for an existing failing test; if none, write the smallest test that captures the exact broken behavior (the tests-first skill covers conventions) and run it to see it fail. If the project has no test suite, reproduce with a script or manual steps and say so in the PR.
- **Isolate**: trace the call flow from the entry point to the divergence, reading each file on the path. State the root cause in one sentence before changing anything. If the real fix needs a design change beyond a patch, stop and tell the user instead of widening scope.
- **Patch**: change only the identified location. The reproducing test must now pass; run the full suite and the build to check for regressions. If the patch introduces a regression, revert it and rethink.
- **Review and deliver**: run the code-review skill once on the patch, fix blocking findings (minimally), run the unslop skill as the last edit, commit with a Conventional Commit (`fix(<scope>): ...`, `Refs: <ticket>`), and open the PR with the create-draft-pr skill, putting the root cause and the reproducing test in the description.

Common places to look, by symptom:
- Null reference or wrong data: missing guard on optional values, missing join/include, wrong field mapping, timezone not normalized, a filter excluding expected rows.
- Auth errors: permission middleware, role/scope on the route, token not passed or validated.
- 500 on an endpoint: unhandled exception not mapped to a response, validator not registered, migration not applied, unindexed slow query, N+1.
- Rendering or state bugs: stale closure, missing reactive dependency, state not reset on navigation, direct mutation of shared state.
- Hydration errors: server and client markup differ (dates, locale, random values) or browser APIs used during server rendering.
- Integration bugs: uncaught network errors, response shape changed against the contract, race conditions between requests, prop or event signature mismatch.

## Done when

- A test reproducing the bug failed before the patch and passes now.
- The full suite and the build pass, with no previously passing test broken.
- The diff touches only the broken path.
- The code-review skill reported no blocking findings.
- The unslop skill ran as the last edit, and the checks still pass after it.
- A draft PR is open, stating the root cause, the fix and the reproducing test.

## Limits

- Never refactor, rename or clean up code outside the broken path: it widens the diff and the risk of a bugfix.
- Never edit existing tests to make them pass: a weakened test hides the regression it was written to catch.
- Never push to the default branch: the client reviews every change in a PR.
- Never merge or approve a PR: that is the human reviewer's call.

## Resources

- Skills: tests-first (writing the reproducing test), code-review, unslop, create-draft-pr, wiki-query, report-problem (when a ticket or tool cannot be reached).
