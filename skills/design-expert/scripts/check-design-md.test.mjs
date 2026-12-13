// Run: node --test skills/design-expert/scripts/check-design-md.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkDesignMd, fencedBlock, stripComments } from "./check-design-md.mjs";

const TEMPLATE_PATH = fileURLToPath(
  new URL("../references/design-md-template.md", import.meta.url),
);
const SCRIPT = fileURLToPath(new URL("./check-design-md.mjs", import.meta.url));
const TEMPLATE = readFileSync(TEMPLATE_PATH, "utf8");

// A filled DESIGN.md built from the real template: comments dropped, table
// placeholders replaced by values, empty bullets and empty sections filled.
const GOOD = stripComments(fencedBlock(TEMPLATE))
  .replaceAll("`#...`", "`#2563eb`")
  .split("\n")
  .filter((l) => !l.startsWith("| ... |"))
  .join("\n")
  .replace("| | | Errors, delete actions |", "| #dc2626 | #f87171 | Errors, delete actions |")
  .replace(/^(- \*\*[^*]+:\*\*)[ \t]*$/gm, "$1 value")
  .replace(/^(#{2,6} .+)\n(?:[ \t]*\n)*(?=#{1,6} |---)/gm, "$1\n\nNot configured.\n\n");

test("a document built from the template passes", () => {
  assert.deepEqual(checkDesignMd(GOOD, TEMPLATE), []);
});

test("the raw template fails on placeholders and leftover comments", () => {
  const errors = checkDesignMd(fencedBlock(TEMPLATE), TEMPLATE);
  assert.ok(errors.some((e) => e.includes("template comment left behind")));
  assert.ok(errors.some((e) => e.includes("placeholder cell")));
  assert.ok(errors.some((e) => e.includes("is empty")));
});

test("missing and reordered sections fail", () => {
  assert.ok(checkDesignMd(GOOD.replace("## Dark Mode", "## Night"), TEMPLATE)
    .some((e) => e.includes('missing "## Dark Mode"')));
  assert.ok(checkDesignMd(GOOD.replace("### Neutrals", "### Greys"), TEMPLATE)
    .some((e) => e.includes('missing "### Neutrals"')));
  const [pre, rest] = GOOD.split("## Dark Mode");
  const [dark, post] = rest.split("## Component Library Details");
  const swapped = `${pre}## Component Library Details${post.split("## Component Patterns")[0]}## Dark Mode${dark}## Component Patterns${post.split("## Component Patterns")[1]}`;
  assert.ok(checkDesignMd(swapped, TEMPLATE).some((e) => e.includes("out of order")));
});

test("Component Library Details examples are not required", () => {
  const noShadcn = GOOD.replace(/### shadcn\/ui[\s\S]*?(?=\n---)/, "");
  assert.deepEqual(checkDesignMd(noShadcn, TEMPLATE), []);
  const other = GOOD.replace("### shadcn/ui", "### Material UI");
  assert.deepEqual(checkDesignMd(other, TEMPLATE), []);
});

test("an empty section fails, Not configured passes", () => {
  const emptied = GOOD.replace("### Shadows\n\nNot configured.", "### Shadows");
  assert.ok(checkDesignMd(emptied, TEMPLATE).some((e) => e.includes('"Shadows" is empty')));
});

test("tables keep their header, column count and filled cells", () => {
  assert.ok(checkDesignMd(GOOD.replace("| Token | Light | Dark |", "| Name | Light | Dark |"), TEMPLATE)
    .some((e) => e.includes("table header")));
  assert.ok(checkDesignMd(GOOD.replace("| `--radius` | `0.5rem` | Default", "| `--radius` | Default"), TEMPLATE)
    .some((e) => e.includes("must have 3 cells")));
  assert.ok(checkDesignMd(GOOD.replace("| #dc2626 | #f87171 |", "| | |"), TEMPLATE)
    .some((e) => e.includes("empty or placeholder cell")));
  assert.ok(checkDesignMd(GOOD.replace("`#2563eb`", "`#...`"), TEMPLATE)
    .some((e) => e.includes("empty or placeholder cell")));
});

test("colors must be lowercase hex", () => {
  assert.ok(checkDesignMd(GOOD.replace("`#2563eb`", "`#2563EB`"), TEMPLATE)
    .some((e) => e.includes("#2563EB must be lowercase hex")));
});

test("labelled bullets need their label and a value", () => {
  assert.ok(checkDesignMd(GOOD.replace("- **Strategy:** value", "- **Strategy:**"), TEMPLATE)
    .some((e) => e.includes("**Strategy:**")));
  assert.ok(checkDesignMd(GOOD.replace("- **Icon library:** value\n", ""), TEMPLATE)
    .some((e) => e.includes("**Icon library:**")));
});

test("the AI rules must be a numbered list from 1", () => {
  const rules = GOOD.slice(GOOD.indexOf("## Rules for AI Agents"));
  const body = rules.replace(/^\d+\. /gm, "- ");
  assert.ok(checkDesignMd(GOOD.replace(rules, body), TEMPLATE)
    .some((e) => e.includes("numbered list")));
  assert.ok(checkDesignMd(GOOD.replace("\n2. **Spacing", "\n3. **Spacing"), TEMPLATE)
    .some((e) => e.includes("numbered list")));
});

test("CLI: PASS, FAIL and usage exit codes", () => {
  const run = (args, input) =>
    spawnSync(process.execPath, [SCRIPT, ...args], { input, encoding: "utf8" });
  const pass = run(["--template", TEMPLATE_PATH, "-"], GOOD);
  assert.equal(pass.status, 0);
  assert.equal(pass.stdout, "PASS\n");
  const fail = run(["--template", TEMPLATE_PATH, "-"], GOOD.replace("## Dark Mode", "## Night"));
  assert.equal(fail.status, 1);
  assert.match(fail.stdout, /^FAIL \(1\)\n- missing "## Dark Mode"\n$/);
  assert.equal(run([]).status, 2);
  assert.equal(run(["-"]).status, 2);
  assert.equal(run(["--template", TEMPLATE_PATH, "/no/such/file.md"]).status, 2);
  assert.equal(run(["--template", "/no/such/template.md", "-"], GOOD).status, 2);
});

test("a section holding only a nested comment is empty", () => {
  assert.ok(checkDesignMd(GOOD.replace("### Container\n\nNot configured.", "### Container\n\n<!<!-- a -->-- b -->"), TEMPLATE).some((e) => e.includes("is empty")));
});
