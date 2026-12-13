# Inventory, slicing and counterparts

Read this when cutting the story: Requirement Inventory, slicing strategies, Slice Ledger, counterparts and contract points.

## Step 5 — Requirement Inventory

Build it before slicing and reprint it with the Ledger after every detour:

| #   | Requirement | Exact wording | Source (story line / design state) | Covered by slice(s) |
| --- | ----------- | ------------- | ---------------------------------- | ------------------- |

Every acceptance criterion, copy string, enum value, URL, rule and design state in the story
becomes one row. No slicing starts until the inventory is complete.

---

## Step 6 — Slicing engine

**Deployability test** for every candidate slice. Any "no" means it is a layer, not a slice — reslice:

1. Can a user or consumer **observe** new behaviour once it ships (even behind a flag)?
2. Can the team **deploy it without waiting** on another team or slice?
3. Does it deliver **behaviour**, not a layer?

**Find boundaries with Given–When–Then.** Each scenario is a candidate slice with its acceptance criteria built in.

**Slicing strategies** — pick the smallest valuable cut:

| Strategy         | Cut by             | Example                                               |
| ---------------- | ------------------ | ----------------------------------------------------- |
| Workflow step    | one step of a flow | "add to cart" before "checkout"                       |
| Business rule    | one rule           | ">$100 free shipping" before "international shipping" |
| Data variation   | one data type      | "credit card" before "PayPal"                         |
| Operation        | one operation      | "create" before "edit" and "delete"                   |
| Happy path first | the success case   | "completes checkout" before "payment fails"           |
| Platform         | one platform       | "desktop web" before "mobile"                         |
| Performance      | works first        | "returns results" before "under 200 ms"               |

**Design-driven boundaries.** The populated view is the happy path; empty, loading and error
states follow immediately after it (as part of the same slice when the story is already small);
desktop vs mobile is a platform cut; data variants are data-variation cuts.

**Rules:**

- **A story that is already small is one slice.** INVEST-screen the story (Independent, Negotiable, Valuable, Estimable, Small, Testable). If it passes Small (≤2 days, ≤24 files), its scenarios and states become acceptance criteria inside one slice.
- **Slice-count check.** Estimate the story's total changed files. Expect about (total ÷ 24, rounded up) slices. Up to double is fine; more needs a one-line reason in the Ledger. A 28-file story is 2 slices, never 7.
- **Merge pass**, after slicing and before rendering. Merge two slices when all hold: together they still fit one slice; they share a flag (or neither needs one) and mostly touch the same files; neither is worth deploying without the other. Log each merge in the Ledger.
- **Open work: 1 + 2.** A developer actively works on one slice and holds at most two more open (in review, waiting, blocked). Order the slices so nobody needs more than 3 open at once; merge instead of queueing more.
- **Implementation order.** Number slices in the order they should be built. A slice may depend only on lower-numbered slices.
- **Sizing assumes one pull request per slice.**
- **Contracts grow in small steps.** Add only the fields a slice needs, backward-compatible, so each side can deploy on its own.
- **Error handling is not deferred.** Key edge and error cases go in the slice that ships the happy path, or the one right after it.
- **Acceptance criteria always cover**, where they apply: the flag-off behaviour (unchanged), read-only and role-based views, and records saved in the old shape before this change.

**Slice Ledger** — keep it for the whole conversation and reprint it at every checkpoint:

| #   | Slice | Scope | Files (est.) | Flag | Counterpart | Status (queued / rendered / created) | Notes (merges, reasons) |
| --- | ----- | ----- | ------------ | ---- | ----------- | ------------------------------------ | ----------------------- |

---

## Step 7 — Counterparts and contract points

**Counterparts** (single-sided slices only). Read the story's subtasks from Step 1:

- Existing slices from Step 1c start with `[SLICE` and carry a `Scope` field — pair each new slice with the other-side slice(s) covering the same behaviour.
- Hand-made subtasks are matched by title and description.
- Confirm every pairing with the developer before using it.

Set the slice's `Counterpart` to exactly one of:

| Value                                                              | Meaning                                                   | QA-ready line                                           |
| ------------------------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------- |
| `<ID> — <title>`                                                   | half of full-stack work; the other half exists            | `only when counterpart <ID> is complete`                |
| `⚠ none found`                                                     | half of full-stack work; the other half doesn't exist yet | `only when counterpart still to be created is complete` |
| `Not needed: no backend change` / `Not needed: no frontend change` | genuinely one-sided work                                  | `this slice alone`                                      |
| `N/A: full-stack`                                                  | both sides are in this slice                              | `this slice alone`                                      |

**Earlier slices that go out of date.** Creating new slices changes existing slices from Step 1c in
two ways. Prepare the exact line changes now, show them in Step 9 and apply them in Step 10:

- **Every existing slice:** the total `N` grows, so its title `[SLICE n/N]`, its `Slice:` line and its technical prompt's first line get the new total.
- **An existing slice paired with a new one whose `Counterpart` is `⚠ none found`:**
  - `Counterpart:` → `<new slice ID> — <new slice title>`
  - `QA-ready:` → `only when counterpart <new slice ID> is complete`
  - each `Confirms: … (⚠ none found)` under Unconfirmed contract points → `Confirms: … (<new slice ID>)`

An existing slice that says `Not needed: no … change` but now has a counterpart contradicts the new
run: ask the developer which is right before changing anything.

**A single-sided slice describes only its own side.** Read the other side's code (Step 2) to work
out what this slice needs — field names, payload shapes, validation, existing screens — but put
nothing about stubs, mocks or the other side's implementation into the slice. Its Technical details
keep only its own block (`### Frontend` or `### Backend`); its contract lists only the operations it
uses or provides.

**Unconfirmed contract points.** When a single-sided slice relies on a contract detail the other side
has not confirmed (a field name, a value format, an enum value), list it as `A1`, `A2`, … under
"Unconfirmed contract points", each with the side that must confirm it. Add a matching `Pending` line
for every point under "Contract confirmations". When the developer names the person who confirms,
write `@<name>` in the Confirmer line; otherwise write `Tag the confirming developer here`. Full-stack
slices, and slices whose contract is already confirmed in code, have `None` and
`N/A: no unconfirmed points`.

How the loop runs after creation (explained to the team in the skill's README):

1. The implementing developer marks each point in code as `ASSUMPTION(A1)`, kept in one constant or helper.
2. The confirming developer edits the point's line under "Contract confirmations": `Confirmed as assumed` or `Corrected: <actual value>`, with their name and date.
3. The implementing developer updates the constant, removes the marker, updates any acceptance criteria the correction changes, and sets `Aligned in code: Yes`.
4. The slice is QA-ready only when every point is confirmed or corrected, aligned, and no `ASSUMPTION(` markers remain.

---
