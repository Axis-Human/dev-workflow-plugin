// Run: node --test skills/init-project/scripts/check-agents-md.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkAgentsMd, fencedBlock } from "./check-agents-md.mjs";

const TEMPLATE_PATH = fileURLToPath(
  new URL("../references/agents-md-template.md", import.meta.url),
);
const SCRIPT = fileURLToPath(new URL("./check-agents-md.mjs", import.meta.url));
const TEMPLATE = readFileSync(TEMPLATE_PATH, "utf8");

const GOOD = `# Project Context

## Project Type
fullstack web-app

## Stack

### Language & Runtime
TypeScript 5.4, Node.js 20

### Framework
Next.js 14 (App Router)

## Project Structure
- \`src/\`: application code

## Environment Variables
- \`DATABASE_URL\`: Postgres connection
- \`API_KEY=\`

## Development Commands
\`\`\`bash
# install
pnpm install
pnpm dev
\`\`\`
`;

test("a filled document passes", () => {
  assert.deepEqual(checkAgentsMd(GOOD, TEMPLATE), []);
});

test("the unfilled template fails on its leftover comments and empty sections", () => {
  const errors = checkAgentsMd(fencedBlock(TEMPLATE), TEMPLATE);
  assert.ok(errors.some((e) => e.includes("template comment")));
  assert.ok(errors.some((e) => e.includes("is empty")));
});

test("optional stack subsections may be omitted", () => {
  const noSub = GOOD.replace(/### Language[\s\S]*?(?=## Project Structure)/, "Node.js 20\n\n");
  assert.deepEqual(checkAgentsMd(noSub, TEMPLATE), []);
});

test("missing, reordered and empty required sections fail", () => {
  assert.ok(checkAgentsMd(GOOD.replace("## Project Type\nfullstack web-app\n\n", ""), TEMPLATE)
    .some((e) => e.includes('missing "## Project Type"')));
  const swapped = GOOD.replace("## Project Structure\n- `src/`: application code\n\n", "") +
    "\n## Project Structure\n- `src/`\n";
  assert.ok(checkAgentsMd(swapped, TEMPLATE).some((e) => e.includes("out of order")));
  assert.ok(checkAgentsMd(GOOD.replace("fullstack web-app", ""), TEMPLATE)
    .some((e) => e.includes('"Project Type" is empty')));
  assert.ok(checkAgentsMd(GOOD.replace("# Project Context", "# Context"), TEMPLATE)
    .some((e) => e.includes('missing "# Project Context"')));
});

test("a Stack section with neither text nor subsections is empty", () => {
  const bare = GOOD.replace(/### Language[\s\S]*?(?=## Project Structure)/, "");
  assert.ok(checkAgentsMd(bare, TEMPLATE).some((e) => e.includes('"Stack" is empty')));
});

test("shell comments in a code fence are not headings", () => {
  const withFence = GOOD.replace("pnpm dev", "pnpm dev\n# Project Type");
  assert.deepEqual(checkAgentsMd(withFence, TEMPLATE), []);
});

test("environment values fail, bare keys pass", () => {
  const leaked = GOOD.replace("- `API_KEY=`", "API_KEY=sk-123");
  assert.ok(checkAgentsMd(leaked, TEMPLATE).some((e) => e.includes('"API_KEY" has a value')));
});

test("CLI: PASS, FAIL and usage exit codes", () => {
  const run = (args, input) =>
    spawnSync(process.execPath, [SCRIPT, ...args], { input, encoding: "utf8" });
  const pass = run(["--template", TEMPLATE_PATH, "-"], GOOD);
  assert.equal(pass.status, 0);
  assert.equal(pass.stdout, "PASS\n");
  const fail = run(["--template", TEMPLATE_PATH, "-"], GOOD.replace("fullstack web-app", ""));
  assert.equal(fail.status, 1);
  assert.match(fail.stdout, /^FAIL \(1\)\n- "Project Type" is empty\n$/);
  assert.equal(run([]).status, 2);
  assert.equal(run(["-"]).status, 2);
  assert.equal(run(["--template", TEMPLATE_PATH, "/no/such/file.md"]).status, 2);
  assert.equal(run(["--template", "/no/such/template.md", "-"], GOOD).status, 2);
});

test("a section holding only a nested comment is empty", () => {
  assert.ok(checkAgentsMd(GOOD.replace("fullstack web-app", "<!<!-- a -->-- b -->"), TEMPLATE).some((e) => e.includes("is empty")));
});
