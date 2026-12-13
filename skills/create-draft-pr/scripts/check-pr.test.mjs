// Run: node --test skills/create-draft-pr/scripts/check-pr.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { checkPr } from "./check-pr.mjs";

const TEMPLATE_PATH = new URL("../../../templates/pull_request_template.md", import.meta.url).pathname;
const SCRIPT = new URL("./check-pr.mjs", import.meta.url).pathname;
const templateText = readFileSync(TEMPLATE_PATH, "utf8");
const check = (prText) => checkPr({ prText, templateText });

const GOOD = `## Description 📝

- add JWT refresh to \`AuthService.refresh\`
- fix redirect loop in the \`/login\` route

## Module

- Section Name: M1
- Sprint: <!-- TBD -->

## Shared Code Impact

- Shared code affected/modified?: Yes
- Shared code modified (list files): \`src/shared/http.ts\`
- Team notified of shared code changes?: No

## FYI 🙋

@octocat, dev@example.com

## Screenshots 📸

No UI changes in this PR.

## Testing

- Breaking changes: No
- Manual testing completed: Yes
- Unit tests added/updated: Yes

## Release Readiness

- Ready for release: Yes
- Needs additional work: No
`;

test("valid body passes", () => {
  assert.deepEqual(check(GOOD), []);
});

test("sections: missing, extra, repeated and misordered fail", () => {
  assert.ok(check(GOOD.replace(/## Module[\s\S]*?(?=## Shared)/, "")).some((e) => e.includes("missing section")));
  assert.ok(check(GOOD + "\n## Notes\nhi\n").some((e) => e.includes("unexpected section")));
  assert.ok(check(GOOD + "\n## Testing\n- Breaking changes: No\n").some((e) => e.includes("repeated")));
  const swapped = GOOD.replace("## Module", "## TMP").replace("## Shared Code Impact", "## Module").replace("## TMP", "## Shared Code Impact");
  assert.ok(check(swapped).some((e) => e.includes("order")));
});

test("empty sections fail, TBD counts as content", () => {
  assert.ok(check(GOOD.replace("No UI changes in this PR.", "")).some((e) => e.includes("is empty")));
  assert.deepEqual(check(GOOD.replace("No UI changes in this PR.", "<!-- TBD -->")), []);
});

test("template fields are required and Yes/No fields answered", () => {
  assert.ok(check(GOOD.replace("- Needs additional work: No\n", "")).some((e) => e.includes('missing "- Needs additional work:"')));
  assert.ok(check(GOOD.replace("Breaking changes: No", "Breaking changes: (Yes/No)")).some((e) => e.includes("must be Yes or No")));
  assert.ok(check(GOOD.replace("Breaking changes: No", "Breaking changes: Maybe")).some((e) => e.includes("must be Yes or No")));
  assert.ok(check(GOOD.replace("Sprint: <!-- TBD -->", "Sprint:")).some((e) => e.includes('"Sprint" is empty')));
});

test("placeholders, template comments and guidance text fail", () => {
  assert.ok(check(GOOD.replace("Section Name: M1", "Section Name: M{N}")).some((e) => e.includes("placeholder")));
  assert.ok(check(GOOD.replace("No UI changes in this PR.", "<!-- add screenshots -->\nsee below")).some((e) => e.includes("template comment")));
  assert.ok(check(GOOD.replace("@octocat, dev@example.com", "> Please tag (@) people who need to be noticed about this changes")).some((e) => e.includes("template text")));
  assert.ok(check(GOOD.replace("## Description 📝\n", "## Description 📝\n\nuse the below semantics for listing what is in this PR\n")).some((e) => e.includes("template text")));
  assert.deepEqual(check(GOOD.replace("No UI changes in this PR.", "Renders `{N}` items.")), []);
});

test("description bullets start with the template's verbs and say what", () => {
  assert.ok(check(GOOD.replace("- add JWT", "- added JWT")).some((e) => e.includes("bullet must start")));
  assert.ok(check(GOOD.replace("- fix redirect loop in the `/login` route", "- fix")).some((e) => e.includes("bullet must start")));
  assert.ok(check(GOOD.replace(/- add JWT.*\n- fix.*\n/, "Some prose.\n")).some((e) => e.includes("needs bullets")));
});

test("a project template drives the sections", () => {
  const tpl = "## Summary\n\n## Risk\n- Rollback plan: text\n";
  const body = "## Summary\nDid it.\n\n## Risk\n- Rollback plan: revert\n";
  assert.deepEqual(checkPr({ prText: body, templateText: tpl }), []);
  assert.ok(checkPr({ prText: body.replace("- Rollback plan: revert\n", ""), templateText: tpl }).length > 0);
});

const run = (args, input) => spawnSync(process.execPath, [SCRIPT, ...args], { input, encoding: "utf8" });

test("CLI: PASS exits 0, FAIL lists differences and exits 1, stdin works", () => {
  const ok = run(["--template", TEMPLATE_PATH, "-"], GOOD);
  assert.equal(ok.status, 0);
  assert.equal(ok.stdout, "PASS\n");
  const bad = run(["--template", TEMPLATE_PATH, "-"], GOOD.replace("Needs additional work: No", "Needs additional work: ?"));
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /^FAIL \(\d+\)\n- /);
});

test("CLI: usage errors exit 2", () => {
  assert.equal(run([], "").status, 2);
  assert.equal(run(["-"], GOOD).status, 2);
  assert.equal(run(["--template", TEMPLATE_PATH], GOOD).status, 2);
  assert.equal(run(["--template", "/nonexistent/x.md", "-"], GOOD).status, 2);
  assert.equal(run(["--template", TEMPLATE_PATH, "/nonexistent/pr.md"], "").status, 2);
  assert.equal(run(["--bogus", "--template", TEMPLATE_PATH, "-"], GOOD).status, 2);
});

test("a nested comment does not pass as content", () => {
  assert.ok(check(GOOD.replace("No UI changes in this PR.", "<!<!-- a -->-- b -->")).length > 0);
});
