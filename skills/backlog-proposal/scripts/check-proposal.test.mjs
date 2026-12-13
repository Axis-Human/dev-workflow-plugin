// Run: node --test skills/backlog-proposal/scripts/check-proposal.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { checkProposal } from "./check-proposal.mjs";

const TPL_URL = new URL("../../../templates/clickup/backlog_proposal_template.md", import.meta.url);
const TEMPLATE = readFileSync(TPL_URL, "utf8");
const SCRIPT = new URL("./check-proposal.mjs", import.meta.url).pathname;
const run = (args, input) => spawnSync("node", [SCRIPT, ...args], { input, encoding: "utf8" });

const GOOD = `# Show required attachments before the applicant starts

**One-line summary:** Applicants see the required attachments up front, so fewer submissions stay as drafts.

---

## 1. Origin

- **Proposed by:** Ana
- **Date:** 2026-05-02

---

## 2. Problem

### What happens today?

Applicants fill the whole form and get stuck at Attachments.

### How do they solve it today? (current workaround)

Admins call them to ask for the missing document.

### What happens if we do nothing?

Drafts keep piling up and admins keep calling.

---

## 3. Affected users

| Role | How it affects them today | Frequency | Severity (Low/Medium/High) |
| --- | --- | --- | --- |
| Applicant | Abandons the submission | Weekly | High |
| Admin | Calls applicants | Daily | Medium |

### Concrete scenario

An applicant reaches Attachments, does not know which plan to upload and leaves.

---

## 4. Evidence

- **Usage data:** Metabase drafts query — Link: https://example.com/q — Finding: 62% of drafts stop at Attachments

**Confidence that the problem is real:** ☐ Low ☑ Medium ☐ High

**Why:** One query and the admins' reports agree.

---

## 5. Proposed solution

### Description

The applicant sees a checklist of required attachments before starting.

### User flow (step by step)

1. Open a new submission
2. See the checklist
3. Start the form

### Business rules

Only an admin can mark an attachment as not required.

### Edge cases

Historical drafts keep their current behavior.

### Permissions by role

| Action | Applicant | Admin |
| --- | --- | --- |
| See the checklist | Yes | Yes |
| Mark not required | No | Yes |

### Notifications / communications involved

None

---

## 6. Prototype / initial design

- **Link:** https://example.com/figma
- **Fidelity:** ☐ Sketch ☑ Wireframe ☐ Hi-fi mockup ☐ Clickable prototype
- **What it shows:** The checklist screen
- **What it does NOT show / still undefined visually:** Empty state
- **Reviewed with design?** ☐ Yes (who): ☑ No

---

## 7. Value

### Value per role

| Role | Concrete benefit |
| --- | --- |
| Applicant | Knows what to bring |
| Admin | Fewer calls |

### Impact on the product mission

Faster, cleaner submissions.

### Validation hypothesis

We believe that **showing the checklist** will achieve **fewer drafts** for **applicants**.
We will know we are right when we see **draft abandonment at Attachments below 30%**.

---

## 8. Scope

### Included

- Checklist before the form

### Out of scope (for now)

- Automatic attachment validation

### Possible future phases

Validate attachments on upload.

---

## 9. Technical analysis

### Affected modules

- ☑ Submissions
- ☐ Notifications

### Impact on the data model

None

### Historical data

No backfill needed.

### Integrations / external services

None

### Performance / scalability

No heavy queries.

**Reviewed with backend / frontend / tech lead?** ☐ Yes (who): ☑ No

---

## 10. Estimate

**Size:** ☐ S (< 1 week) ☑ M (1–2 weeks) ☐ L (1 sprint) ☐ XL (needs a SPIKE or a split)

### Rough breakdown

| Area | Estimated hours |
| --- | --- |
| Design | ⚠ MISSING: not yet reviewed with design |
| Frontend | 16 |
| Backend | 8 |
| QA | 6 |
| **Total** | ⚠ MISSING: design hours |

**Confidence in the estimate:** ☑ Low ☐ Medium ☐ High

**Assumptions behind the estimate:** No new data model.

---

## 11. Risks and dependencies

| Risk / dependency | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Rules differ per tenant | Medium | Medium | Read the rules from configuration |

---

## 12. Open questions

### For the client

1. Which attachments are always required?

### For the team

1. Is the rules configuration already exposed?

---

## Summary

We propose a checklist of required attachments up front, to cut abandoned drafts; we need design and backend review to decide.
`;

const check = (t) => checkProposal(t, TEMPLATE);
const has = (t, part) => assert.ok(check(t).some((e) => e.includes(part)), `${part}: ${check(t)}`);

test("a valid proposal passes against the real template", () => {
  assert.deepEqual(check(GOOD), []);
});

test("title and one-line summary are required", () => {
  has(GOOD.replace(/^# .*\n/, ""), "title");
  has(GOOD.replace(/\*\*One-line summary:\*\* .*/, "**One-line summary:**"), "One-line summary");
  has(GOOD.replace(/\*\*One-line summary:\*\* .*\n/, ""), "One-line summary");
});

test("headings: missing, renamed, reordered, repeated, extra", () => {
  has(GOOD.replace("## 8. Scope", "## 8. Alcance"), '8. Scope');
  has(GOOD.replace(/### Edge cases[\s\S]*?### Permissions/, "### Permissions"), "Edge cases");
  has(GOOD.replace("## 11. Risks and dependencies", "## 11b").replace("## 12. Open questions", "## 11. Risks and dependencies").replace("## 11b", "## 12. Open questions"), "out of order");
  has(GOOD + "\n## 12. Open questions\n", "twice");
  has(GOOD.replace("## Summary", "## Extra\n\nx\n\n## Summary"), "not in the template");
});

test("placeholders and the template comment fail, code spans do not", () => {
  for (const p of ["{Role 1}", "{{x}}", "<Role>", "[...]", "[what's missing]"])
    has(GOOD.replace("Applicant | Abandons", `${p} | Abandons`), "placeholder");
  has("<!-- note -->\n" + GOOD, "placeholder");
  assert.deepEqual(check(GOOD.replace("Admins call them", "Admins call them via `<phone>`")), []);
  has(GOOD.replace("**One-line summary:**", '> Example: "Show the applicant a checklist of required attachments before they start, to reduce the number of submissions left as drafts."\n\n**One-line summary:**'), "example hint");
});

test("⚠ MISSING must say what is missing", () => {
  has(GOOD.replace("Empty state", "⚠ MISSING:"), "MISSING");
  assert.deepEqual(check(GOOD.replace("Empty state", "⚠ MISSING: not designed yet")), []);
});

test("empty sections and table cells fail; tables keep fixed rows", () => {
  has(GOOD.replace("Faster, cleaner submissions.", ""), "empty");
  has(GOOD.replace("| Admin | Calls applicants | Daily | Medium |", "| Admin | Calls applicants | | Medium |"), "empty cell");
  has(GOOD.replace("| QA | 6 |\n", ""), 'missing the "QA" row');
  has(GOOD.replace("| **Total** | ⚠ MISSING: design hours |\n", ""), "Total");
  has(GOOD.replace("| Role | How it affects", "| Persona | How it affects"), '"Role" column');
});

test("choice lines need all options and exactly one tick", () => {
  has(GOOD.replace("☐ S (< 1 week) ☑ M", "☑ S (< 1 week) ☑ M"), "exactly one");
  has(GOOD.replace("☐ S (< 1 week) ☑ M", "☐ S (< 1 week) ☐ M"), "exactly one");
  has(GOOD.replace(" ☐ XL (needs a SPIKE or a split)", ""), "Size");
  has(GOOD.replace("☑ Low ☐ Medium ☐ High", "☐ Low ☐ Medium ☐ High"), "Confidence in the estimate");
});

test("origin and severity values", () => {
  has(GOOD.replace("2026-05-02", "02/05/2026"), "Date");
  has(GOOD.replace("2026-05-02", "2026-02-30"), "Date");
  has(GOOD.replace("**Proposed by:** Ana", "**Proposed by:**"), "Proposed by");
  has(GOOD.replace("| Daily | Medium |", "| Daily | Urgent |"), "severity");
});

test("evidence needs a real source or confidence Low", () => {
  const noSource = GOOD.replace(/- \*\*Usage data:\*\*.*\n/, "- **Usage data:** ⚠ MISSING: no query yet\n");
  has(noSource, "no real source");
  assert.deepEqual(check(noSource.replace("☐ Low ☑ Medium", "☑ Low ☐ Medium")), []);
});

test("hypothesis, open questions, list items", () => {
  has(GOOD.replace("**fewer drafts**", "fewer drafts"), "Validation hypothesis");
  has(GOOD.replace("1. Which attachments are always required?", "Which attachments?"), "For the client");
  has(GOOD.replace("- Checklist before the form", "Checklist"), "Included");
  has(GOOD.replace("1. Open a new submission", "Open a new submission"), "User flow");
});

test("Summary is 1-3 lines and last", () => {
  has(GOOD + "b\nc\nd\n", "1 to 3");
  has(GOOD.replace(/## Summary\n\n.*\n/, "## Summary\n"), "Summary");
  has(GOOD + "\n## 1. Origin\n", "last section");
});

test("CLI: PASS, FAIL and usage errors", () => {
  const t = TPL_URL.pathname;
  const ok = run(["--template", t, "-"], GOOD);
  assert.equal(ok.status, 0);
  assert.equal(ok.stdout, "PASS\n");
  const bad = run(["--template", t, "-"], GOOD.replace("2026-05-02", "soon"));
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /^FAIL \(1\)\n- Origin "Date"/);
  assert.equal(run([]).status, 2);
  assert.equal(run(["p.md"]).status, 2);
  assert.equal(run(["--template", "/nonexistent.md", "-"], GOOD).status, 2);
  assert.equal(run(["--template", t, "/nonexistent.md"]).status, 2);
});
