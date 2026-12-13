// Run: node --test skills/plan-expert/scripts/check-plan.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkPlan, parseTemplate, DEFAULT_TEMPLATE } from "./check-plan.mjs";

const SCRIPT = fileURLToPath(new URL("./check-plan.mjs", import.meta.url));
const template = parseTemplate(readFileSync(DEFAULT_TEMPLATE, "utf8"));
const DONE = template.done.join("\n");

const subtask = (n, dep = "None") => `### Subtask ${n} — Add endpoint ${n}
#### Context
Users need endpoint ${n}.
#### What to implement
Add a handler.
#### Where
\`src/api/handler${n}.ts\`
#### Acceptance criteria
- [ ] Returns 200 for valid input
#### Out of scope
N/A
#### Depends on
${dep}
#### Technical notes
Reuse the \`Result<T>\` helper.
#### Definition of done
${DONE}
`;
const plan = (count = 4, goal = "Ship the feature") =>
  `## Plan: Feature\n**Goal:** ${goal}   **Scope:** backend   **Subtasks:** ${count}\n\n` +
  Array.from({ length: count }, (_, i) => subtask(i + 1, i ? `Subtask ${i} — Add endpoint ${i}` : "None")).join("\n");

const GOOD = plan();
const fails = (text, needle) => {
  const e = checkPlan(text, template);
  assert.ok(e.length > 0, "expected a failure");
  if (needle) assert.ok(e.some((x) => x.includes(needle)), `no "${needle}" in ${JSON.stringify(e)}`);
};

test("template is read from the shared file", () => {
  assert.equal(template.sections.length, 8);
  assert.equal(template.done.length, 5);
});

test("well-formed plan passes", () => {
  assert.deepEqual(checkPlan(GOOD, template), []);
  assert.deepEqual(checkPlan(plan(10), template), []);
});

test("header and subtask count are enforced", () => {
  fails(GOOD.replace("## Plan:", "# Plan:"), "line 1");
  fails(GOOD.replace("**Scope:** backend", ""), "line 2");
  fails(GOOD.replace("**Subtasks:** 4", "**Subtasks:** 5"), "header says 5");
  fails(plan(3), "expected 4-10");
  fails(plan(11), "expected 4-10");
});

test("numbering without gaps", () => {
  fails(GOOD.replace("### Subtask 3 — Add endpoint 3", "### Subtask 5 — Add endpoint 3"), "numbered 5");
  fails(GOOD.replace("### Subtask 2 — ", "### Task 2 — "), "heading must be");
});

test("every section is required, ordered and non-empty", () => {
  fails(GOOD.replace("#### Out of scope\nN/A\n", ""), 'missing section(s) "Out of scope"');
  fails(GOOD.replace("#### Technical notes", "#### Notes"), "unknown section");
  fails(GOOD.replace("#### Context\nUsers need endpoint 1.\n", "#### Context\n"), "is empty");
  const swapped = GOOD.replace("#### Context\nUsers need endpoint 1.\n#### What to implement\nAdd a handler.", "#### What to implement\nAdd a handler.\n#### Context\nUsers need endpoint 1.");
  fails(swapped, "out of order");
});

test("Where needs a path, Acceptance criteria a checklist", () => {
  fails(GOOD.replace("`src/api/handler1.ts`", "the api layer"), "no file path");
  assert.deepEqual(checkPlan(GOOD.replace("`src/api/handler1.ts`", "N/A"), template), []);
  fails(GOOD.replace("- [ ] Returns 200 for valid input", "Returns 200"), "checkbox list");
});

test("Depends on points at an earlier subtask", () => {
  fails(GOOD.replace("#### Depends on\nSubtask 1 — Add endpoint 1", "#### Depends on\nSubtask 3 — Add endpoint 3"), "not an earlier");
  fails(GOOD.replace("#### Depends on\nSubtask 1 — Add endpoint 1", "#### Depends on\nafter the first one"), "must be");
});

test("Definition of done must carry every template line", () => {
  fails(GOOD.replace(template.done[1] + "\n", ""), "missing");
});

test("placeholders fail, code is exempt", () => {
  fails(GOOD.replace("Add a handler.", "Add a <what>."), "placeholder");
  fails(GOOD.replace("Add a handler.", "TODO"), "placeholder");
  assert.deepEqual(checkPlan(GOOD, template), []); // `Result<T>` in code passes
});

test("CLI: PASS, FAIL and usage errors leave no files behind", () => {
  const dir = mkdtempSync(join(tmpdir(), "check-plan-"));
  try {
    const ok = join(dir, "ok.md");
    const bad = join(dir, "bad.md");
    writeFileSync(ok, GOOD);
    writeFileSync(bad, GOOD.replace("**Subtasks:** 4", "**Subtasks:** 9"));
    const run = (...a) => spawnSync(process.execPath, [SCRIPT, ...a], { encoding: "utf8" });
    assert.equal(run(ok).stdout, "PASS\n");
    assert.equal(run(ok).status, 0);
    const f = run(bad);
    assert.equal(f.status, 1);
    assert.match(f.stdout, /^FAIL \(1\)\n- header says 9/);
    assert.equal(spawnSync(process.execPath, [SCRIPT, "-"], { input: GOOD, encoding: "utf8" }).status, 0);
    assert.equal(run().status, 2);
    assert.equal(run(join(dir, "missing.md")).status, 2);
    assert.equal(run("--template", join(dir, "nope.md"), ok).status, 2);
    assert.equal(run("--template").status, 2);
    assert.deepEqual(readdirSync(dir).sort(), ["bad.md", "ok.md"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
