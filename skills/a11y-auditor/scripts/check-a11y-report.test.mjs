// Run: node --test skills/a11y-auditor/scripts/check-a11y-report.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkA11yReport, fencedBlock } from "./check-a11y-report.mjs";

const TEMPLATE_PATH = fileURLToPath(
  new URL("../references/report-format.md", import.meta.url),
);
const SCRIPT = fileURLToPath(new URL("./check-a11y-report.mjs", import.meta.url));
const TEMPLATE = readFileSync(TEMPLATE_PATH, "utf8");

const GOOD = `## A11y Audit Report

**Environment:** Web
**Conformance Level:** AA
**Files / Components Reviewed:** src/Hero.tsx, src/Nav.tsx

---

### ❌ Violations
| WCAG | Level | Issue | Location | Fix |
|------|-------|-------|----------|-----|
| 1.1.1 | A | Missing alt on the logo image | Nav.tsx:8 | Add alt="Acme" |
| 1.4.3 | AA | Muted text is 3.1:1 on white | Hero.tsx:22 | Darken to #595959 |

### ⚠️ Warnings (manual verification needed)
| WCAG | Level | Issue | Location | Notes |
|------|-------|-------|----------|-------|
| 2.4.7 | AA | Focus ring may be clipped | Nav.tsx:30 | Check with keyboard |

### ✅ Passed
- 2.1.1: all controls reachable by keyboard
- 3.1.1: lang attribute set on html

---

### Summary
- **Violations:** 2
- **Warnings:** 1
- **Passed:** 2
- **Overall:** Fails Level AA

### Recommended Next Steps
1. Add the missing alt text
2. Fix the muted text contrast
`;

const errorsOf = (text) => checkA11yReport(text, TEMPLATE);
const has = (text, part) => errorsOf(text).some((e) => e.includes(part));

test("a well-formed report passes", () => {
  assert.deepEqual(errorsOf(GOOD), []);
});

test("an empty-table report that passes the audit is valid", () => {
  const clean = GOOD.replace(/^\| (1\.1\.1|1\.4\.3|2\.4\.7) .*\n/gm, "")
    .replace("**Violations:** 2", "**Violations:** 0")
    .replace("**Warnings:** 1", "**Warnings:** 0")
    .replace("Fails Level", "Passes Level")
    .replace(/1\. Add[\s\S]*$/, "");
  assert.deepEqual(errorsOf(clean), []);
});

test("the raw template fails on placeholders and its example row", () => {
  const errors = errorsOf(fencedBlock(TEMPLATE));
  assert.ok(errors.some((e) => e.includes("placeholder <list>")));
  assert.ok(errors.some((e) => e.includes("example row")));
});

test("missing and reordered sections fail", () => {
  assert.ok(has(GOOD.replace("### ✅ Passed", "### Done"), 'missing "### ✅ Passed"'));
  assert.ok(has(GOOD.replace("### Summary", "### Totals"), 'missing "### Summary"'));
  const [a, b] = GOOD.split("### Summary");
  assert.ok(has(`${a}### Recommended Next Steps\n1. x\n### Summary${b.split("### Recommended")[0]}`, "out of order"));
});

test("header fields need an allowed value", () => {
  assert.ok(has(GOOD.replace("**Environment:** Web", "**Environment:** Desktop"), '"Environment" must be one of'));
  assert.deepEqual(errorsOf(GOOD.replace("**Environment:** Web", "**Environment:** Mobile (React Native)")), []);
  assert.ok(has(GOOD.replace("**Environment:** Web", "**Environment:** Mobile (<platform>)"), "placeholder <platform>"));
  assert.ok(has(GOOD.replace("**Conformance Level:** AA", "**Conformance Level:** AA+"), '"Conformance Level" must be one of'));
  assert.ok(has(GOOD.replace(/\*\*Files .*\n/, ""), '"Files / Components Reviewed" is missing'));
});

test("table headers and column counts are enforced", () => {
  assert.ok(has(GOOD.replace("| WCAG | Level | Issue | Location | Fix |", "| WCAG | Issue | Fix |"), "table header"));
  assert.ok(has(GOOD.replace("| Nav.tsx:8 | Add", "| Add"), "must have 5 cells"));
  assert.ok(has(GOOD.replace("| Nav.tsx:8 |", "| |"), "empty cell"));
});

test("WCAG ids must exist and match their level", () => {
  assert.ok(has(GOOD.replace("| 1.1.1 | A |", "| 1.1 | A |"), "not a WCAG 2.2 criterion id"));
  assert.ok(has(GOOD.replace("| 1.1.1 | A |", "| 4.1.1 | A |"), "not a WCAG 2.2 criterion id")); // removed in 2.2
  assert.ok(has(GOOD.replace("| 1.1.1 | A |", "| 1.1.1 | AA |"), "is Level A, not \"AA\""));
  assert.ok(has(GOOD.replace("| 1.1.1 | A |", "| 1.1.1 | Major |"), "is Level A, not \"Major\""));
  assert.deepEqual(errorsOf(GOOD.replace("| 1.1.1 | A |", "| 1.1.1, 4.1.2 | A |")), []);
});

test("a finding above the Conformance Level fails", () => {
  const aaa = GOOD.replace("| 2.4.7 | AA |", "| 1.4.6 | AAA |");
  assert.ok(has(aaa, "above the report's Conformance Level AA"));
  assert.deepEqual(errorsOf(aaa.replace("**Conformance Level:** AA", "**Conformance Level:** AAA").replace("Fails Level AA", "Fails Level AAA")), []);
});

test("Summary counts must match what is listed", () => {
  assert.ok(has(GOOD.replace("**Violations:** 2", "**Violations:** 3"), "Violations says 3 but 2 are listed"));
  assert.ok(has(GOOD.replace("**Warnings:** 1", "**Warnings:** 0"), "Warnings says 0 but 1 are listed"));
  assert.ok(has(GOOD.replace("**Passed:** 2", "**Passed:** X"), "must be a number"));
  assert.ok(has(GOOD.replace("- **Passed:** 2\n", ""), '"- **Passed:**" is missing'));
  assert.ok(has(GOOD.replace("- 3.1.1: lang attribute set on html\n", ""), "Passed says 2 but 1 are listed"));
});

test("Overall must agree with the violations and the level", () => {
  assert.ok(has(GOOD.replace("Fails Level AA", "Passes Level AA"), 'Overall "Passes" does not match 2 violation'));
  assert.ok(has(GOOD.replace("Fails Level AA", "Fails Level A"), "Conformance Level is AA"));
  assert.ok(has(GOOD.replace("Fails Level AA", "Failed"), "Overall must look like"));
});

test("next steps are a numbered list, required when something was found", () => {
  assert.ok(has(GOOD.replace(/1\. Add[\s\S]*$/, ""), "Recommended Next Steps must be a numbered list"));
  assert.ok(has(GOOD.replace("2. Fix", "3. Fix"), "Recommended Next Steps must be"));
});

test("CLI: PASS, FAIL and usage exit codes", () => {
  const run = (args, input) =>
    spawnSync(process.execPath, [SCRIPT, ...args], { input, encoding: "utf8" });
  const pass = run(["--template", TEMPLATE_PATH, "-"], GOOD);
  assert.equal(pass.status, 0);
  assert.equal(pass.stdout, "PASS\n");
  const fail = run(["--template", TEMPLATE_PATH, "-"], GOOD.replace("**Violations:** 2", "**Violations:** 3"));
  assert.equal(fail.status, 1);
  assert.match(fail.stdout, /^FAIL \(1\)\n- Summary: Violations says 3 but 2 are listed\n$/);
  assert.equal(run([]).status, 2);
  assert.equal(run(["-"]).status, 2);
  assert.equal(run(["--template", TEMPLATE_PATH, "/no/such/file.md"]).status, 2);
  assert.equal(run(["--template", "/no/such/template.md", "-"], GOOD).status, 2);
});
