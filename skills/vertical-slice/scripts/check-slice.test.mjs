// Run: node --test skills/vertical-slice/scripts/check-slice.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkSlice, main, parseArgs } from "./check-slice.mjs";

const TEMPLATE_PATH = fileURLToPath(
  new URL("../../../templates/clickup/vertical_slice_template.md", import.meta.url),
);
const templateText = readFileSync(TEMPLATE_PATH, "utf8");

// A full-stack slice with no flag and no contract points, rendered from the template.
const VALID = `# [SLICE 2/3] Reset a password from the login page

## Slice

- **Parent story:** 86abc — Password reset
- **Slice:** 2 of 3 (implementation order)
- **Scope:** Full-stack
- **Counterpart:** N/A: full-stack
- **Depends on:** None

---

## Dark release

- **Flag required:** no
- **Removal:** N/A

## Data source

- **Source:** Real contract

---

## Definition of Ready

- [ ] GWT defined
- [ ] ≤ 2 working days (active)
- [ ] ≤ 24 files changed (est.), or up to 45 if most of them are small edits such as renames or moved files
- [ ] Testable
- [ ] Dependencies resolved

## Definition of Done

- [ ] Integrated to trunk
- [ ] Unit tests pass
- [ ] Code reviewed
- [ ] Deployable: no incomplete behaviour is reachable
- [ ] Docs updated
- [ ] No known defects
- [ ] QA-ready: this slice alone
- [ ] Contract points: N/A

---

## Vertical slice

As a **member**, I can **request a reset link by email** [happy path].

## Acceptance criteria (GWT)

- **Given** a registered email **When** I submit the form **Then** I see a confirmation

---

## Estimate

- **Active days:** ≤ 2 working days (hard limit)
- **Files (est.):** 12 (deep)
- **Expected lead time:** 3.5 working days (active + typical review/QA wait)
- **Confidence:** High
- **Baseline:** defaults: no merged PRs yet

---

## Technical details

### Frontend

- **Changes:** reset form and success state
- **Contract used:** one call
  - write \`requestReset\` (web/api.ts:10), uses \`ResetInput.email\`

\`\`\`ts
{ email: string }
\`\`\`

- **Evidence:** existing form
  - \`web/src/LoginForm.tsx :: LoginForm\` (line 12)

### Backend

- **Changes:** reset endpoint
- **Contract provided:** one operation
  - write \`requestReset\` (api/routes.ts:20), extends \`ResetInput.email\`

\`\`\`ts
{ email: string }
\`\`\`

- **Schema/migration delta:** none
- **Evidence:** existing auth service
  - \`api/src/auth.ts :: AuthService\` (line 30)

---

## Unconfirmed contract points

None

## Contract confirmations

Filled in by the confirming side. The implementing side then aligns its code and this slice.

N/A: no unconfirmed points

---

## Design reference

- **Design:** none provided
- **States covered:** populated, error
- **Source material:** none
- **Layout rule:** The current app layout and styling take priority. Only add or change what this slice needs.

---

## Technical prompt

_Use when handing this slice to an agent or a planning skill: copy the block below as-is._

\`\`\`text
Implement "[SLICE 2/3] Reset a password from the login page", a subtask of ClickUp story 86abc (https://app.clickup.com/t/86abc).
Read the slice first. Its acceptance criteria, contract and contract confirmations are the source of truth.

Goal: As a member, I can request a reset link by email.
Scope: Full-stack
Feature flag: No flag.

Target files:
- web/src/LoginForm.tsx: add the form

Frontend:
- Reuse LoginForm

Backend:
- Extend AuthService

Contract assumptions:
- None

Tests:
- api/auth.test.ts: reset request is accepted

Validation: npm test. All must pass.
Done when: every acceptance criterion passes and validation is green. Stop there and summarise the changes for review.
\`\`\`
`;

const run = (sliceText, extra = {}) => checkSlice({ sliceText, templateText, n: null, total: null, ...extra });
const has = (errs, s) => errs.some((e) => e.includes(s));
/** Replaces `from` with `to`, failing loudly if the fixture no longer contains it. */
const edit = (from, to) => {
  assert.ok(VALID.includes(from), `fixture lacks: ${from}`);
  return VALID.replace(from, to);
};

test("valid slice passes", () => assert.deepEqual(run(VALID), []));

test("title and numbering", () => {
  assert.ok(has(run(edit("# [SLICE 2/3]", "# SLICE 2/3")), "Title must match"));
  assert.ok(has(run(VALID, { n: 1 }), "expected 1"));
  assert.ok(has(run(VALID, { total: 4 }), "expected 4"));
  assert.ok(has(run(edit("2 of 3 (impl", "1 of 3 (impl")), '"Slice" must read'));
});

test("scope and counterpart rules", () => {
  assert.ok(has(run(edit("**Scope:** Full-stack", "**Scope:** Everything")), '"Scope" must be one of'));
  assert.ok(has(run(edit("N/A: full-stack\n- **Depends", "⚠ none found\n- **Depends")), "full-stack slice must have"));
});

test("flag, removal and deployable rules", () => {
  assert.ok(has(run(edit("**Flag required:** no", "**Flag required:** maybe")), '"Flag required" must be'));
  assert.ok(has(run(edit("**Removal:** N/A", "**Removal:** later")), '"Removal" must be "N/A"'));
  assert.ok(has(run(edit("Deployable: no incomplete behaviour is reachable", "Deployable: ok")), '"Deployable" must be'));
});

test("data source rules", () => {
  assert.ok(has(run(edit("**Source:** Real contract", "**Source:** N/A")), "must state its data source"));
  assert.ok(has(run(edit("**Source:** Real contract", "**Source:** Guess")), '"Source" must be one of'));
});

test("QA-ready follows the counterpart", () => {
  assert.ok(has(run(edit("QA-ready: this slice alone", "QA-ready: later")), '"QA-ready" must be "this slice alone"'));
});

test("sizing fields", () => {
  assert.ok(has(run(edit("≤ 2 working days (hard limit)", "3 days")), '"Active days" must read'));
  assert.ok(has(run(edit("12 (deep)", "30 (deep)")), "Over 24 files"));
  assert.ok(has(run(edit("12 (deep)", "50 (shallow)")), "never over 45"));
  assert.deepEqual(run(edit("12 (deep)", "30 (shallow)")), []);
  assert.ok(has(run(edit("3.5 working days", "3.5 days")), '"Expected lead time" must be'));
  assert.ok(has(run(edit("**Confidence:** High", "**Confidence:** Sure")), '"Confidence" must be one of'));
});

test("story and acceptance criteria shape", () => {
  assert.ok(has(run(edit("I can **request a reset link by email** [happy path].", "I can request a link.")), '"Vertical slice" must be one line'));
  assert.ok(has(run(edit("**Given** a registered email **When** I submit the form **Then** I see a confirmation", "It works")), "Given/When/Then"));
});

test("contract points and confirmations must pair up", () => {
  const withPoint = VALID.replace(
    "None\n\n## Contract confirmations",
    "- **Confirmer:** @ana\n- **A1** `ResetInput.email`: assumed a string. Confirms: Backend (86xyz — API)\n\n## Contract confirmations",
  ).replace(
    "N/A: no unconfirmed points",
    "- **A1** Status: Pending · Confirmed by: @ana, 2026-01-01 · Aligned in code: No",
  ).replace("Contract points: N/A", "Contract points: every point confirmed and aligned, no `ASSUMPTION(` markers left");
  assert.deepEqual(run(withPoint), []);
  assert.ok(has(run(withPoint.replace("**A1** Status", "**A2** Status")), "must match the confirmation IDs"));
  assert.ok(has(run(edit("N/A: no unconfirmed points", "- **A1** Status: Pending · Confirmed by: @a, 2026-01-01 · Aligned in code: No")), "go together"));
  assert.ok(has(run(edit("Contract points: N/A", "Contract points: done")), '"Contract points" must be "N/A"'));
});

test("technical prompt names the same slice and scope", () => {
  assert.ok(has(run(edit('Implement "[SLICE 2/3]', 'Implement "[SLICE 1/3]')), "must name the same"));
  assert.ok(has(run(edit("Scope: Full-stack\nFeature", "Scope: Frontend only\nFeature")), '"Scope:" must start with'));
});

test("structure: missing heading and leftover placeholders", () => {
  assert.ok(run(edit("## Data source\n", "")).length > 0);
  assert.ok(has(run(edit("**Parent story:** 86abc", "**Parent story:** {story ID}")), "placeholder"));
  assert.ok(has(run(edit("reset form and success state", "{made up}")), "placeholder"));
});

test("parseArgs and main: usage errors exit 2, success exit 0, failure exit 1", () => {
  assert.throws(() => parseArgs(["slice.md"]), /required/);
  assert.throws(() => parseArgs(["--template", "t", "--n", "0", "s"]), /positive/);
  assert.throws(() => parseArgs(["--template", "t", "--bogus", "s"]), /unknown/);

  const out = [];
  const write = process.stdout.write;
  const err = process.stderr.write;
  process.stdout.write = (s) => (out.push(s), true);
  process.stderr.write = () => true;
  try {
    assert.equal(main([]), 2);
    assert.equal(main(["--template", "/no/such/file", "/no/such/slice"]), 2);
    const dir = mkdtempSync(join(tmpdir(), "check-slice-"));
    try {
      const good = join(dir, "good.md");
      const bad = join(dir, "bad.md");
      writeFileSync(good, VALID);
      writeFileSync(bad, VALID.replace("# [SLICE 2/3]", "# SLICE"));
      assert.equal(main(["--template", TEMPLATE_PATH, good]), 0);
      assert.equal(out.join(""), "PASS\n");
      out.length = 0;
      assert.equal(main(["--template", TEMPLATE_PATH, bad]), 1);
      assert.match(out.join(""), /^FAIL \(\d+\)\n- /);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  } finally {
    process.stdout.write = write;
    process.stderr.write = err;
  }
});
