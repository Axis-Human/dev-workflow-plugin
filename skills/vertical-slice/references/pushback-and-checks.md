# Common pushback and red flags

Read this when the developer pushes back on the cut, or before the preview to check for red flags.

## Common pushback

| Pushback                                                   | Response                                                                                                                                                             |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Split it into a frontend slice and a backend slice."      | Only when the work is genuinely one-sided or the developer chooses it. Otherwise one slice carries the whole flow. A single-sided half is never QA-ready on its own. |
| "Build the whole schema or API first, wire the UI later."  | A layer ships no observable behaviour and its untested contract piles up risk. Slice through every layer the flow needs.                                             |
| "Ship the happy path, backlog the error cases."            | Error handling is not optional. The key edge cases go in the same slice or the very next one.                                                                        |
| "This story is fine at a week, we'll go faster."           | More than 2 days means reslice. Smaller batches are the fix, not speed.                                                                                              |
| "We can't deploy without the other team."                  | That's an undefined contract. Agree it, list the unconfirmed points, and each side deploys on its own behind the flag.                                               |
| "We drifted into a bug, let's keep going there."           | Resolve it, fold it into the slice, reprint the Ledger and Inventory, resume the queue.                                                                              |
| "Every scenario and design state should be its own slice." | More slices means more open work, not faster delivery. Run the merge pass; a small story is one slice.                                                               |
| "It's 35 files, but it's still one slice."                 | Past 24 files most changes miss 2 days. Cut at a deployable seam; only shallow changes may go wider.                                                                 |
| "They can pick up a 4th while one waits for review."       | Review or unblock the open ones first. More open work makes each one finish later.                                                                                   |

## Red flags — stop and fix

- A slice delivers a layer, not behaviour (fails the deployability test).
- A slice has 10 or more acceptance criteria, or an estimate over 2 days.
- More than double (total files ÷ 24) slices with no Ledger reason, or a small story cut into several slices.
- The slice order leaves a developer with more than 3 open slices.
- A single-sided slice that mentions stubs, mocks or the other side's implementation.
- A missing counterpart that is not in the report.
- An earlier slice still saying `⚠ none found` after its counterpart was created, with no update and no manual edit in the report.
- Contract point IDs that don't match between the two contract sections.
- A design state from the story that no slice covers.
- The Ledger or Inventory is missing or stale after a detour.
- Writing source code, or creating any file in the project.

## Final self-check (print before Step 9)

- (a) the input is a complete user story, or the developer chose to continue and every slice carries the warning
- (b) the Requirement Inventory is complete and every row is covered by a slice
- (c) every identifier in every slice is grounded with `path :: symbol`
- (d) exact wording from the story is intact
- (e) every slice passed `check-slice.mjs`
- (f) the baseline source is stated; the slice count is within the check; every merge and extra slice has a Ledger reason
- (g) every single-sided slice has a counterpart value, and the QA-ready line matches it

_Adapted for the Axis Human toolbox by @bronz3beard from the vertical-slice decomposer in tech-lead-stack._
