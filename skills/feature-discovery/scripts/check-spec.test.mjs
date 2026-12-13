// Run: node --test skills/feature-discovery/scripts/check-spec.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkSpec, parseTemplate, DEFAULT_TEMPLATE } from "./check-spec.mjs";

const SCRIPT = fileURLToPath(new URL("./check-spec.mjs", import.meta.url));
const sections = parseTemplate(readFileSync(DEFAULT_TEMPLATE, "utf8"));

const GOOD = `# Feature: Feature flag panel

## Summary
Internal panel to toggle flags. It cuts release risk.

## Problem Statement
Flags are edited in code today, so every toggle needs a deploy.

## Goals
- Toggle a flag in under 30 seconds

## Functional Requirements
### Toggling
- FR-01: An admin can enable or disable a flag from the panel
- FR-02: Each change is logged with user and time

## Business Rules
- BR-01: Only admins can change production flags

## Edge Cases & Error Handling
- Flag deleted while open: show a "flag no longer exists" message

## Acceptance Criteria
- [ ] Toggling a flag takes effect without a deploy
- [ ] Every change appears in the audit log

## Notes
Uses \`Map<string, Flag>\` internally.
`;
const fails = (text, needle, opts) => {
  const e = checkSpec(text, sections, opts);
  assert.ok(e.length > 0, "expected a failure");
  if (needle) assert.ok(e.some((x) => x.includes(needle)), `no "${needle}" in ${JSON.stringify(e)}`);
};

test("template sections are read from templates.md", () => {
  assert.equal(sections[0], "Summary");
  assert.ok(sections.includes("Acceptance Criteria") && sections.includes("Open Questions"));
});

test("well-formed spec passes", () => {
  assert.deepEqual(checkSpec(GOOD, sections), []);
});

test("title is required", () => {
  fails(GOOD.replace("# Feature: Feature flag panel", "# Flag panel"), "line 1");
});

test("sections: known, once, in order, non-empty", () => {
  fails(GOOD.replace("## Notes", "## Remarks"), "not a section");
  fails(GOOD.replace("## Notes", "## Goals"), "twice");
  const swapped = GOOD.replace("## Summary\nInternal panel to toggle flags. It cuts release risk.\n\n## Problem Statement\nFlags are edited in code today, so every toggle needs a deploy.", "## Problem Statement\nFlags are edited in code today, so every toggle needs a deploy.\n\n## Summary\nInternal panel to toggle flags. It cuts release risk.");
  fails(swapped, "out of order");
  fails(GOOD.replace("- Toggle a flag in under 30 seconds\n", ""), "is empty");
});

test("required sections are enforced and configurable", () => {
  fails(GOOD.replace(/## Business Rules[\s\S]*?\n\n(?=## Edge)/, "").replace(/## Goals[\s\S]*?\n\n(?=## Functional)/, ""), 'required section "## Goals"');
  const noBR = GOOD.replace(/## Business Rules[\s\S]*?\n\n(?=## Edge)/, "");
  assert.deepEqual(checkSpec(noBR, sections), []); // optional by default
  fails(noBR, 'required section "## Business Rules"', { require: ["Business Rules"] });
});

test("acceptance criteria must be a checkbox list", () => {
  fails(GOOD.replace(/- \[ \] Toggling[^\n]*\n- \[ \] Every[^\n]*/, "It works"), "checkbox list");
  fails(GOOD.replace("- [ ] Toggling", "- Toggling").replace("- [ ] Every", "- Every"), "checkbox list");
  fails(GOOD.replace("## Acceptance Criteria", "## Criteria"), "not a section");
});

test("FR and BR items need ids, unique", () => {
  fails(GOOD.replace("- FR-01:", "- ").replace("- FR-02:", "- "), 'needs "- FR-01');
  fails(GOOD.replace("FR-02", "FR-01"), "FR-01 is used twice");
  fails(GOOD.replace("BR-01: Only", "Only"), 'needs "- BR-01');
});

test("placeholders fail, code is exempt", () => {
  fails(GOOD.replace("Internal panel", "<what it does> panel"), "placeholder");
  fails(GOOD.replace("Flags are edited", "TBD"), "placeholder");
});

test("CLI: PASS, FAIL and usage errors leave no files behind", () => {
  const dir = mkdtempSync(join(tmpdir(), "check-spec-"));
  try {
    const ok = join(dir, "ok.md");
    const bad = join(dir, "bad.md");
    writeFileSync(ok, GOOD);
    writeFileSync(bad, GOOD.replace("# Feature: ", "# "));
    const run = (...a) => spawnSync(process.execPath, [SCRIPT, ...a], { encoding: "utf8" });
    assert.equal(run(ok).stdout, "PASS\n");
    const f = run(bad);
    assert.equal(f.status, 1);
    assert.match(f.stdout, /^FAIL \(1\)\n- line 1/);
    assert.equal(spawnSync(process.execPath, [SCRIPT, "-"], { input: GOOD, encoding: "utf8" }).status, 0);
    assert.equal(run("--require", "Business Rules,Notes", ok).status, 0);
    assert.equal(run("--require", "Open Questions", ok).status, 1);
    assert.equal(run().status, 2);
    assert.equal(run("--criteria").status, 2);
    assert.equal(run(join(dir, "missing.md")).status, 2);
    assert.equal(run("--template", join(dir, "nope.md"), ok).status, 2);
    assert.deepEqual(readdirSync(dir).sort(), ["bad.md", "ok.md"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
