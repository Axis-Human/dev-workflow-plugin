// Run: node --test skills/generate-readme/scripts/check-readme.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkReadme, fencedBlock, stripComments } from "./check-readme.mjs";

const TEMPLATE_PATH = fileURLToPath(
  new URL("../references/readme-template.md", import.meta.url),
);
const SCRIPT = fileURLToPath(new URL("./check-readme.mjs", import.meta.url));
const TEMPLATE = readFileSync(TEMPLATE_PATH, "utf8");

// A filled README built from the real template: no logo, comments dropped,
// every placeholder replaced by a value, the optional step 4 removed.
const GOOD = stripComments(fencedBlock(TEMPLATE))
  .split("\n")
  .filter((l) => !l.includes("<img") && !/^4\. *$/.test(l))
  .join("\n")
  .replace(/<(?!\/?(?:div|h3|a|span|img|br)[\s>/])[^<>\n]+>/g, "x");

test("a README built from the template passes", () => {
  assert.deepEqual(checkReadme(GOOD, TEMPLATE), []);
});

test("the raw template fails on placeholders and comments", () => {
  const errors = checkReadme(fencedBlock(TEMPLATE), TEMPLATE);
  assert.ok(errors.some((e) => e.includes("placeholder <project-name>")));
  assert.ok(errors.some((e) => e.includes("template comment left behind")));
});

test("a missing or reordered section fails", () => {
  assert.ok(checkReadme(GOOD.replace("## 🚀 Deployment", "## Deploys"), TEMPLATE)
    .some((e) => e.includes("Deployment")));
  const [pre, rest] = GOOD.split("## 🚀 Deployment");
  const [dep, contact] = rest.split("## 📞 Contact");
  const swapped = `${pre}## 📞 Contact${contact}\n## 🚀 Deployment${dep}`;
  assert.ok(checkReadme(swapped, TEMPLATE).some((e) => e.includes("out of order")));
});

test("emoji do not matter in headings, but the nav links must resolve", () => {
  const noEmoji = GOOD.replace("## 🚀 Deployment", "## Deployment");
  const errors = checkReadme(noEmoji, TEMPLATE);
  assert.ok(errors.every((e) => e.includes("nav link")), errors.join("; "));
  assert.ok(errors.some((e) => e.includes('"#-deployment" does not match')));
});

test("the header block and nav links are required", () => {
  assert.ok(checkReadme(GOOD.replace('<div align="center">', ""), TEMPLATE)
    .some((e) => e.includes("header block")));
  assert.ok(checkReadme(GOOD.replace(/ *<a href="#-contact">[\s\S]*?<\/a>\n/, ""), TEMPLATE)
    .some((e) => e.includes('"#-contact" is missing')));
});

test("an empty section fails, a TODO marker counts as filled", () => {
  const emptied = GOOD.replace(/## 🚀 Deployment[\s\S]*?(?=## 📞)/, "## 🚀 Deployment\n\n");
  assert.ok(checkReadme(emptied, TEMPLATE).some((e) => e.includes('"🚀 Deployment" is empty')));
  const todo = GOOD.replace(/## 🚀 Deployment[\s\S]*?(?=## 📞)/, "## 🚀 Deployment\n\n<!-- TODO: fill in -->\n\n");
  assert.deepEqual(checkReadme(todo, TEMPLATE), []);
});

test("Contribution and Contact keep their fixed lines and labels", () => {
  assert.ok(checkReadme(GOOD.replace("**fix**: patches a bug", "**fix**: repairs"), TEMPLATE)
    .some((e) => e.includes("Contribution: fixed line")));
  assert.ok(checkReadme(GOOD.replace("For support or questions, please contact:", "Contact us:"), TEMPLATE)
    .some((e) => e.includes("Contact: fixed line")));
  assert.ok(checkReadme(GOOD.replace(/Tech Lead: .*/, "Lead: x"), TEMPLATE)
    .some((e) => e.includes('"Tech Lead:" line is missing')));
  assert.deepEqual(checkReadme(GOOD.replace(/Tech Lead: .*/, "Tech Lead: <!-- TODO: fill in -->"), TEMPLATE), []);
});

test("the commands table keeps its header and column count", () => {
  assert.ok(checkReadme(GOOD.replace("| Command | Action |", "| Cmd | Action |"), TEMPLATE)
    .some((e) => e.includes("table header")));
  assert.ok(checkReadme(GOOD.replace("| ⚙️ | `x` | x |", "| ⚙️ | `x` |"), TEMPLATE)
    .some((e) => e.includes("must have 3 cells")));
});

test("a placeholder left in a filled README fails", () => {
  assert.ok(checkReadme(GOOD.replace("git clone git@github.com:x/x.git", "git clone git@github.com:<org>/<repo>.git"), TEMPLATE)
    .some((e) => e.includes("placeholder <org>")));
});

test("shell comments in code blocks are not headings", () => {
  assert.deepEqual(checkReadme(GOOD.replace("```bash\nx\n```", "```bash\n# install\nx\n```"), TEMPLATE), []);
});

test("CLI: PASS, FAIL and usage exit codes", () => {
  const run = (args, input) =>
    spawnSync(process.execPath, [SCRIPT, ...args], { input, encoding: "utf8" });
  const pass = run(["--template", TEMPLATE_PATH, "-"], GOOD);
  assert.equal(pass.status, 0);
  assert.equal(pass.stdout, "PASS\n");
  const fail = run(["--template", TEMPLATE_PATH, "-"], GOOD.replace("## 🚀 Deployment", "## Deploys"));
  assert.equal(fail.status, 1);
  assert.match(fail.stdout, /^FAIL \(\d+\)\n- /);
  assert.equal(run([]).status, 2);
  assert.equal(run(["-"]).status, 2);
  assert.equal(run(["--template", TEMPLATE_PATH, "/no/such/file.md"]).status, 2);
  assert.equal(run(["--template", "/no/such/template.md", "-"], GOOD).status, 2);
});

test("a section holding only a nested comment is empty", () => {
  const section = GOOD.split(/\n(?=#{2,4} )/).find((s) => s.startsWith("#### Prerequisites"));
  assert.ok(checkReadme(GOOD.replace(section, "#### Prerequisites\n\n<!<!-- a -->-- b -->\n"), TEMPLATE).some((e) => e.includes("empty")));
});
