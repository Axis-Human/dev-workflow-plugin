// Run: node --test skills/create-issue/scripts/check-issue.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { checkIssue } from "./check-issue.mjs";

const TEMPLATE_PATH = new URL("../../../templates/issue_template.md", import.meta.url).pathname;
const SCRIPT = new URL("./check-issue.mjs", import.meta.url).pathname;
const templateText = readFileSync(TEMPLATE_PATH, "utf8");
const check = (issueText) => checkIssue({ issueText, templateText });

const GOOD = `# Login button does nothing on Safari

## Expected Behavior
Clicking "Log in" opens the dashboard.

## Current Behavior
Nothing happens and the console shows a TypeError.

## Steps to Reproduce
1. Open /login in Safari 17
2. Enter valid credentials
3. Click "Log in"

## Context (Environment)
Trying to reach the dashboard. macOS 14, Safari 17.2, app v2.3.1.

## Possible Solution
The click handler uses \`structuredClone\`, which Safari 17 lacks.

---
**ClickUp Task:** https://app.clickup.com/t/86abc123
`;

test("valid issue passes, with or without the optional section", () => {
  assert.deepEqual(check(GOOD), []);
  const noSolution = GOOD.replace(/## Possible Solution\n.*\n\n/, "");
  assert.deepEqual(check(noSolution), []);
});

test("title is required and must not be the placeholder", () => {
  assert.ok(check(GOOD.replace("# Login button does nothing on Safari\n\n", "")).some((e) => e.includes("first line")));
  assert.ok(check(GOOD.replace("Login button does nothing on Safari", "[Issue Title]")).some((e) => e.includes("placeholder")));
});

test("missing, repeated, extra and misordered sections fail", () => {
  assert.ok(check(GOOD.replace("## Current Behavior\nNothing happens and the console shows a TypeError.\n\n", "")).some((e) => e.includes("missing section")));
  assert.ok(check(GOOD.replace("## Context", "## Current Behavior\nagain\n\n## Context")).some((e) => e.includes("repeated")));
  assert.ok(check(GOOD.replace("## Possible Solution", "## Notes")).some((e) => e.includes("unexpected section")));
  const swapped = GOOD.replace("## Expected Behavior", "## TMP").replace("## Current Behavior", "## Expected Behavior").replace("## TMP", "## Current Behavior");
  assert.ok(check(swapped).some((e) => e.includes("order")));
});

test("empty sections fail, even the optional one when present", () => {
  assert.ok(check(GOOD.replace("Clicking \"Log in\" opens the dashboard.", "")).some((e) => e.includes("is empty")));
  assert.ok(check(GOOD.replace(/## Possible Solution\n.*\n/, "## Possible Solution\n")).some((e) => e.includes("is empty")));
});

test("steps must be numbered from 1, in sequence, with text", () => {
  assert.ok(check(GOOD.replace("1. Open", "- Open")).some((e) => e.includes("numbered")));
  assert.ok(check(GOOD.replace("2. Enter", "3. Enter")).some((e) => e.includes("should be numbered 2")));
  assert.ok(check(GOOD.replace("3. Click \"Log in\"", "3.")).some((e) => e.includes("empty")));
  assert.ok(check(GOOD.replace(/1\. Open.*\n2\..*\n3\..*\n/, "Open it and click.\n")).some((e) => e.includes("numbered")));
});

test("placeholders and template comments fail, code is ignored", () => {
  assert.ok(check(GOOD.replace("Safari 17.2", "{browser}")).some((e) => e.includes("placeholder")));
  assert.ok(check(GOOD.replace("Safari 17.2", "<!--- How has this issue affected you? -->")).some((e) => e.includes("placeholder")));
  assert.ok(check(GOOD.replace("1. Open /login in Safari 17", "1. <step>")).some((e) => e.includes("placeholder")));
  assert.deepEqual(check(GOOD.replace("Safari 17.2", "`{browser}`")), []);
});

test("ClickUp footer is required, a link, and after a --- line", () => {
  assert.ok(check(GOOD.replace(/---\n\*\*ClickUp.*\n/, "")).some((e) => e.includes("ClickUp Task")));
  assert.ok(check(GOOD.replace("https://app.clickup.com/t/86abc123", "<task url>")).some((e) => e.includes("must be a link")));
  assert.ok(check(GOOD.replace("---\n**ClickUp", "**ClickUp")).some((e) => e.includes('"---"')));
  assert.ok(check(GOOD + "Thanks!\n").some((e) => e.includes("ClickUp Task")));
});

test("a project template drives the sections, including its own optional marker", () => {
  const tpl = "---\nname: Bug\n---\n## What\n\n## Steps to Reproduce\n\n## Notes (optional)\n";
  const body = "# T\n\n## What\nx\n\n## Steps to Reproduce\n1. a\n\n---\n**ClickUp Task:** https://app.clickup.com/t/1\n";
  assert.deepEqual(checkIssue({ issueText: body, templateText: tpl }), []);
  assert.ok(checkIssue({ issueText: body.replace("## What", "## Expected Behavior"), templateText: tpl }).length > 0);
});

const run = (args, input) => spawnSync(process.execPath, [SCRIPT, ...args], { input, encoding: "utf8" });

test("CLI: PASS exits 0, FAIL lists differences and exits 1, stdin works", () => {
  const ok = run(["--template", TEMPLATE_PATH, "-"], GOOD);
  assert.equal(ok.status, 0);
  assert.equal(ok.stdout, "PASS\n");
  const bad = run(["--template", TEMPLATE_PATH, "-"], GOOD.replace("1. Open", "- Open"));
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /^FAIL \(\d+\)\n- /);
});

test("CLI: usage errors exit 2", () => {
  assert.equal(run([], "").status, 2);
  assert.equal(run(["-"], GOOD).status, 2); // no --template
  assert.equal(run(["--template", TEMPLATE_PATH], GOOD).status, 2); // no file
  assert.equal(run(["--template", "/nonexistent/x.md", "-"], GOOD).status, 2);
  assert.equal(run(["--template", TEMPLATE_PATH, "/nonexistent/issue.md"], "").status, 2);
  assert.equal(run(["--bogus", "--template", TEMPLATE_PATH, "-"], GOOD).status, 2);
});
