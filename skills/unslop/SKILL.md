---
name: unslop
description: Use when code, tests or docs were just written or changed and the work is about to be committed or put in a pull request, as the last editing step of any code-producing flow (quick-task, implement, implement-task, refactor, bug-fix, e2e-tests or direct edits), or when the user asks to clean AI noise from a branch. Trims needless comments, redundant tests and wordy docs from the change without altering behavior.
argument-hint: [--base-branch <branch>]
allowed-tools: Read Grep Glob Edit Bash
effort: medium
---

# unslop

## Goal

Leave a diff that a person can review in one read: every comment, test and documentation line added by the change earns its place, and the code behaves exactly as it did before this step.

## Why this way

- Generated code tends to explain itself to whoever asked for it. The next reader was not in that conversation and needs only what the code cannot say.
- Noise costs review time twice: it is read once in the PR and maintained afterwards.
- It runs after code-review because fixing findings adds noise too, and before the PR because that is where people start reading. Running it on a reviewed change is safe only while it leaves behavior alone.

## Scope

The lines this branch added or changed: `git diff $(git merge-base <base> HEAD)`, which includes uncommitted work, plus the untracked files of the task from `git status --short`. On the default branch, use only the uncommitted work.

To find `<base>`:

1. The candidates are `--base-branch` or the base the calling flow already chose. Without either, they are the branches the work could have started from: `main`, `master`, `develop`, `staging`, `release/*`, or the previous branch in a chain.
2. Consider each candidate both local and remote-tracking (`main` and `origin/main`), since the local copy may be behind. Leave out this branch and its own remote copy.
3. Take the one with the fewest commits in `git rev-list --count <candidate>..HEAD`. The closest base keeps other people's commits out of the diff, and with them their comments and tests.

If no candidate exists, use only the uncommitted work and say so.

Skip the step when it already ran in this session and nothing was edited since, so nested flows do not repeat it.

## What to clean

**Comments.** Keep a comment when removing it could lead someone to break the code: a hidden constraint, a required order, an external quirk, a unit or format the names do not show. Remove the ones that:
- repeat the code (`// increment the counter`) or label obvious sections;
- defend or excuse a choice ("for simplicity", "used X instead of Y because it is cleaner", "this should be enough for now");
- narrate the edit or the conversation ("now handles nulls", "as requested", "previously this was…").

When a justification hides a real constraint, keep only the constraint:

```
Before: // I decided to run these one by one instead of in parallel, as it is the safer approach given the API limits
After:  // The API rejects concurrent writes to the same account.
```

The reasoning behind a decision belongs in the commit body or the PR description.

Always keep license headers, linter and compiler directives, TODOs with a ticket, doc comments the project requires, and comments another skill's output format calls for (the step comments, `spec`/`seed` headers and `test.fixme()` explanations of e2e-tests).

**Tests.** Only when the change added tests. Aim for the fewest tests that still catch every regression the current ones catch:
- remove a test when another one would fail for the same reason, and tests that only check a mock, the framework or the language;
- merge tests of the same behavior that need different data into the project's parameterized form, keeping distinct behaviors (a rounding rule, an unknown input) as separate tests;
- replace assertions on internals with assertions on the observable result;
- drop unused fixtures, setup and mocks, and name each test after the behavior it protects.

Before removing a test, name the remaining test that covers its behavior. If there is none, keep it. Tests that cover an acceptance criterion or reproduce a bug stay.

**Docs.** Only when the change touched documentation:
- precise: check every command, path, name, default and example against the code, then fix or remove what does not match, and report any changed value so the author can confirm the code is the correct side;
- direct: start with what the reader can do or must know, one idea per sentence, no introductions, sales adjectives or closing summaries;
- made for a person: use the words and language of the surrounding document, show an example where it replaces a paragraph, and do not repeat what another section says;
- current: describe how the system works now. The history of the change belongs in the changelog or the PR.

**Code.** Remove leftovers that cannot affect behavior: unused imports and variables, debug output, commented-out code. Report anything larger (a needless wrapper, a guard that looks impossible to trigger) as a suggestion.

## How to get there

1. Run the project's lint, type check and affected tests (commands in `AGENTS.md`) to have a baseline, or reuse the results if nothing changed since they last ran.
2. Read the diff and edit it file by file. A diff that is already clean needs no edits.
3. Run the same checks again. If one that passed now fails, undo the edit that caused it.
4. Uncommitted work stays in the task's commit. If the task was already committed, commit the cleanup separately (`chore(<scope>): trim comments, tests and docs`, with `Refs: <ticket or n/a>`), staging files by name. Called on its own by the user, leave the edits uncommitted.
5. Report in a few lines: what was removed or merged, which test covers each removed one, and the suggestions left for the author.

## Done when

- Every comment the change added states something the code cannot show.
- Every behavior covered by the change's tests before this step is still covered.
- Every factual claim in the changed docs was checked against the code.
- The checks that passed before still pass, and the report was given.

## Limits

- Never change behavior, public signatures or error handling: the review already happened and nobody would look at that change.
- Never edit lines the branch did not touch, including existing tests and comments: unrelated cleanup hides the real change.
- Never remove a test to turn a suite green or to shorten the diff: lost coverage is invisible in review.
- Never remove a comment whose purpose is unclear: leave it and list it in the report, since it may record a constraint you cannot see.

## Resources

- Called by: quick-task, implement, implement-task, refactor, bug-fix, e2e-tests, orchestrate (direct edits).
- Skills: code-review (runs before), create-draft-pr (runs after), report-problem.
