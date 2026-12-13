// Run: node --test skills/create-task/scripts/check-task.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { checkTask, typeOfTemplate } from "./check-task.mjs";

const dir = new URL("../../../templates/clickup/", import.meta.url);
const tpl = (f) => readFileSync(new URL(f, dir), "utf8");
const SCRIPT = new URL("./check-task.mjs", import.meta.url).pathname;
const TPL = (f) => new URL(f, dir).pathname;
const run = (args, input) => spawnSync("node", [SCRIPT, ...args], { input, encoding: "utf8" });

const US = `# [US] Export invoices as PDF

## User Story

As a **registered user**,
I want to **export an invoice as PDF**
so that **I can send it to my accountant**.

---

## Description

Today invoices can only be printed from the browser.

---

## Acceptance Criteria

- [ ] The invoice page shows an "Export PDF" button
- [ ] The PDF has the same totals as the page

---

## Definition of Done

### Feature-specific

- [ ] The PDF matches the approved design

### General
- [ ] Code review approved by at least one teammate
- [ ] Unit tests written and passing
- [ ] QA validated in the staging environment
- [ ] Successful deploy to staging
- [ ] Feature documented (if applicable)

---

## Dependencies

None

---

## Summary

Add PDF export to invoices so users can share them; verify the PDF totals equal the page.
`;

const BUG = `# [BUG] Save button does nothing

## Severity

**High** — blocks saving settings in production

## Current Behavior

Nothing happens. Error: \`TypeError: x is <undefined>\`

## Expected Behavior

Settings are saved.

## Steps to Reproduce

1. Go to /settings
2. Click Save
3. Nothing happens

**Frequency:** Always

## Environment

- **Browser / OS / Device:** Chrome 124 / macOS 14
- **Affected environment:** Production
- **Build version:** v2.3.1

## Summary

Save is broken on settings in production; confirm the toast appears after the fix.
`;

const IMP = `# [IMP] Shorter checkout

## Context
Checkout.
## Origin
- **Requested by:** Client
- **Date:** 2026-05-02
- **Motivation:** Abandonment.
## Current State
Five steps.
## Requested Change or Improvement
Three steps.
## Expected Impact
Fewer abandons.
## Summary
Cut checkout steps; verify the flow has three.
`;

const SPIKE = `# [SPIKE] Stripe installments

## Central Question

Can we use Stripe for installments without changing the webhooks?

## Context
Blocks billing.
## Expected Deliverable
- [ ] Technical document with findings and conclusion
## Timebox

**1 day** — non-negotiable.

## Summary
Investigate Stripe installments; deliver a findings document.
`;

const TASK = `# [DevOps] Migrate CI to Node 22

## Objective
Node 20 reaches end of life.
## Technical Description
Change the workflow matrix.
## Completion Criteria
- [ ] CI is green on Node 22
## Summary
Move CI to Node 22; confirm a green run.
`;

const CASES = [
  ["us_task_template.md", "US", US],
  ["bug_task_template.md", "BUG", BUG],
  ["imp_task_template.md", "IMP", IMP],
  ["spike_task_template.md", "SPIKE", SPIKE],
  ["task_task_template.md", "TASK", TASK],
];
const check = (f, type, text) => checkTask(text, tpl(f), type);

test("a valid task of each type passes against its real template", () => {
  for (const [f, type, text] of CASES) assert.deepEqual(check(f, type, text), [], f);
});

test("template file name gives the type", () => {
  assert.equal(typeOfTemplate("/x/us_task_template.md"), "US");
  assert.equal(typeOfTemplate("notes.md"), null);
});

test("title prefix must match the type", () => {
  assert.ok(check("us_task_template.md", "US", US.replace("[US]", "[BUG]")).some((e) => e.includes("expected [US]")));
  assert.ok(check("us_task_template.md", "US", US.replace("# [US] ", "# ")).length > 0);
  assert.ok(check("us_task_template.md", "US", US.replace("[US] Export", "[US]Export")).length > 0);
});

test("a [TASK] title uses its area prefix", () => {
  for (const area of ["FE", "BE", "DevOps"]) assert.deepEqual(check("task_task_template.md", "TASK", TASK.replace("[DevOps]", `[${area}]`)), []);
  assert.ok(check("task_task_template.md", "TASK", TASK.replace("[DevOps]", "[TASK]")).some((e) => e.includes("[FE], [BE] or [DevOps]")));
});

test("missing, reordered, repeated and unknown headings fail", () => {
  assert.ok(check("us_task_template.md", "US", US.replace("## Description", "## Details")).length > 0);
  assert.ok(check("us_task_template.md", "US", US.replace(/## Dependencies[\s\S]*?---\n\n/, "")).some((e) => e.includes("Dependencies")));
  const swapped = US.replace("## Description", "## TMP").replace("## Dependencies", "## Description").replace("## TMP", "## Dependencies");
  assert.ok(check("us_task_template.md", "US", swapped).some((e) => e.includes("out of order")));
  assert.ok(check("us_task_template.md", "US", US + "\n## Summary\nx\n").some((e) => e.includes("twice")));
});

test("optional headings may be omitted or present; Open Questions is allowed", () => {
  const withNotes = US.replace("## Summary", "## Technical Notes\n\nUse the PDF service.\n\n---\n\n## Summary");
  assert.deepEqual(check("us_task_template.md", "US", withNotes), []);
  assert.deepEqual(check("us_task_template.md", "US", US + "\n## Open Questions\n\n1. Which locale?\n"), []);
});

test("placeholders left behind fail, code spans do not", () => {
  for (const p of ["{role}", "{{x}}", "<role>", "[...]", "[what's missing]"])
    assert.ok(check("us_task_template.md", "US", US.replace("registered user", p)).some((e) => e.includes("placeholder")), p);
  assert.deepEqual(check("us_task_template.md", "US", US.replace("Dependencies\n\nNone", "Dependencies\n\n`<id>` and CU-abc123")), []);
});

test("checkbox sections and the general checklist are enforced", () => {
  assert.ok(check("us_task_template.md", "US", US.replace(/- \[ \] The invoice[^\n]*\n- \[ \] The PDF has[^\n]*\n/, "Works.\n")).some((e) => e.includes("Acceptance Criteria")));
  assert.ok(check("us_task_template.md", "US", US.replace("- [ ] Unit tests written and passing\n", "")).some((e) => e.includes("Unit tests")));
});

test("empty sections fail", () => {
  assert.ok(check("us_task_template.md", "US", US.replace("Today invoices can only be printed from the browser.", "")).some((e) => e.includes("empty")));
});

test("Summary is 1-3 lines and last", () => {
  assert.ok(check("us_task_template.md", "US", US + "line 2\nline 3\nline 4\n").some((e) => e.includes("1 to 3")));
  assert.ok(check("us_task_template.md", "US", US.replace(/## Summary[\s\S]*$/, "## Summary\n")).some((e) => e.includes("Summary")));
  const notLast = US.replace("## Summary", "## Technical Notes\n\nx\n\n## Summary") + "\n## Dependencies\nNone\n";
  assert.ok(check("us_task_template.md", "US", notLast).length > 0);
});

test("type-specific rules", () => {
  assert.ok(check("us_task_template.md", "US", US.replace("so that **I can send it to my accountant**", "so that I can send it")).some((e) => e.includes("User Story")));
  assert.ok(check("bug_task_template.md", "BUG", BUG.replace("**High**", "**Urgent**")).some((e) => e.includes("Severity")));
  assert.ok(check("bug_task_template.md", "BUG", BUG.replace("**Frequency:** Always", "**Frequency:** Often")).some((e) => e.includes("Frequency")));
  assert.ok(check("bug_task_template.md", "BUG", BUG.replace("1. Go to", "- Go to")).some((e) => e.includes("numbered")));
  assert.ok(check("imp_task_template.md", "IMP", IMP.replace("2026-05-02", "02/05/2026")).some((e) => e.includes("Date")));
  assert.ok(check("imp_task_template.md", "IMP", IMP.replace("2026-05-02", "2026-13-45")).some((e) => e.includes("Date")));
  assert.ok(check("spike_task_template.md", "SPIKE", SPIKE.replace("webhooks?", "webhooks? And Paypal?")).some((e) => e.includes("one question")));
  assert.ok(check("spike_task_template.md", "SPIKE", SPIKE.replace("**1 day**", "1 day")).some((e) => e.includes("Timebox")));
});

test("CLI: PASS, FAIL and usage errors", () => {
  const ok = run(["--template", TPL("bug_task_template.md"), "-"], BUG);
  assert.equal(ok.status, 0);
  assert.equal(ok.stdout, "PASS\n");
  const bad = run(["--template", TPL("bug_task_template.md"), "-"], BUG.replace("[BUG]", "[US]"));
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /^FAIL \(1\)\n- title prefix is \[US\], expected \[BUG\]\n$/);
  assert.equal(run([]).status, 2);
  assert.equal(run(["task.md"]).status, 2);
  assert.equal(run(["--template", "notes.md", "-"], "").status, 2);
  assert.equal(run(["--template", TPL("us_task_template.md"), "/nonexistent.md"]).status, 2);
  assert.equal(run(["--template", "/nonexistent/us_task_template.md", "-"], "").status, 2);
});
