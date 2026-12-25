#!/usr/bin/env node
/**
 * Format check for a feature spec rendered by feature-discovery.
 *
 * The format is read at runtime from the "Feature spec" block in
 * references/templates.md (`--template` to override), so editing the template
 * changes the check. The template says inapplicable sections are omitted, so
 * only a core set is required (`--require`, comma separated). Checked:
 *   - `# Feature: <name>` as the first line
 *   - every `##` section is one the template defines, appears once, in template order, non-empty
 *   - the required sections are present (default: Summary, Problem Statement, Goals,
 *     Functional Requirements, Acceptance Criteria)
 *   - the acceptance criteria section (`--criteria`) is a checkbox list with at least one item
 *   - Functional Requirements has `FR-NN:` items and Business Rules `BR-NN:` items, ids unique
 *   - no placeholders (`<like this>`, TODO, TBD) outside code
 *
 * Writes nothing. Prints "PASS" or "FAIL (n)" plus one "- difference" per line.
 * Uses Node built-ins only.
 *
 * Usage: node check-spec.mjs [--template <templates.md>] [--require "A,B"] [--criteria "Name"] <spec.md|->
 * Exit codes: 0 pass · 1 differences found · 2 usage.
 */

import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;
export const DEFAULT_TEMPLATE = fileURLToPath(
  new URL("../references/templates.md", import.meta.url),
);
export const DEFAULT_REQUIRED = [
  "Summary",
  "Problem Statement",
  "Goals",
  "Functional Requirements",
  "Acceptance Criteria",
];
export const DEFAULT_CRITERIA = "Acceptance Criteria";

const lines = (text) => text.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd());

/**
 * Section names, in order, from the first fenced block under "## Feature spec".
 * @param {string} templateText
 * @returns {string[]}
 */
export function parseTemplate(templateText) {
  const after = templateText.split(/^## Feature spec\s*$/m)[1];
  const block = after && /```[^\n]*\n([\s\S]*?)\n```/.exec(after);
  if (!block) throw new Error('template has no fenced block under "## Feature spec"');
  const names = lines(block[1]).flatMap((l) => {
    const m = /^## (\S.*)$/.exec(l);
    return m ? [m[1].trim()] : [];
  });
  if (names.length === 0) throw new Error("template defines no ## sections");
  return names;
}

/** Text with fenced blocks and inline code removed, so `<T>` in code is not a placeholder. */
const withoutCode = (s) => s.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
const PLACEHOLDER = /<[A-Za-z][^>\n]*>|\b(?:TODO|TBD|FIXME|lorem ipsum)\b/;

/**
 * @param {string} text the rendered spec
 * @param {string[]} sections section names from parseTemplate
 * @param {{require?: string[], criteria?: string}} [opts]
 * @returns {string[]} differences; empty when the spec is well formed
 */
export function checkSpec(text, sections, opts = {}) {
  const required = opts.require ?? DEFAULT_REQUIRED;
  const criteria = opts.criteria ?? DEFAULT_CRITERIA;
  const all = lines(text);
  const errors = [];
  const nonEmpty = all.filter((l) => l !== "");
  if (nonEmpty.length === 0) return ["spec is empty"];
  if (!/^# Feature: \S/.test(nonEmpty[0]))
    errors.push(`line 1: expected "# Feature: <name>", got "${nonEmpty[0].slice(0, 60)}"`);

  // Split at `## ` headings, ignoring fenced code.
  const found = [];
  let fence = false;
  for (const line of all) {
    if (line.startsWith("```")) fence = !fence;
    const h = !fence && /^## (\S.*)$/.exec(line);
    if (h) found.push({ name: h[1].trim(), body: [] });
    else if (found.length) found.at(-1).body.push(line);
  }

  let lastIdx = -1;
  const seen = new Set();
  for (const sec of found) {
    const idx = sections.indexOf(sec.name);
    if (idx === -1) {
      errors.push(`"## ${sec.name}" is not a section of the template`);
    } else {
      if (seen.has(sec.name)) errors.push(`"## ${sec.name}" appears twice`);
      else if (idx < lastIdx) errors.push(`"## ${sec.name}" is out of order (template order: ${sections.join(" → ")})`);
      lastIdx = Math.max(lastIdx, idx);
    }
    seen.add(sec.name);
    if (sec.body.every((l) => l === "")) errors.push(`"## ${sec.name}" is empty (remove the section if it does not apply)`);
  }
  for (const name of required)
    if (!seen.has(name)) errors.push(`required section "## ${name}" is missing`);

  const body = (name) => found.find((s) => s.name === name)?.body.filter((l) => l !== "");
  const ac = body(criteria);
  if (ac && ac.length && !ac.some((l) => /^- \[ \] \S/.test(l)))
    errors.push(`"## ${criteria}" needs a checkbox list ("- [ ] …")`);
  for (const [name, prefix] of [["Functional Requirements", "FR"], ["Business Rules", "BR"]]) {
    const b = body(name);
    if (!b || !b.length) continue;
    const ids = b.flatMap((l) => {
      const m = new RegExp(`^- (${prefix}-\\d{2,}): \\S`).exec(l);
      return m ? [m[1]] : [];
    });
    if (ids.length === 0) errors.push(`"## ${name}" needs "- ${prefix}-01: …" items`);
    const dup = ids.find((id, i) => ids.indexOf(id) !== i);
    if (dup) errors.push(`"## ${name}": ${dup} is used twice`);
  }

  const stray = PLACEHOLDER.exec(withoutCode(all.join("\n")));
  if (stray) errors.push(`placeholder left in the spec: "${stray[0]}"`);
  return errors;
}

/**
 * @param {string[]} argv
 * @returns {number} 0 pass, `EXIT_FAIL` differences found, `EXIT_USAGE` bad arguments or unreadable file.
 */
export function main(argv) {
  let templatePath = DEFAULT_TEMPLATE;
  const opts = {};
  const flags = { "--template": (v) => (templatePath = v), "--require": (v) => (opts.require = v.split(",").map((s) => s.trim()).filter(Boolean)), "--criteria": (v) => (opts.criteria = v) };
  while (argv[0] in flags) {
    if (argv[1] === undefined) {
      argv = [];
      break;
    }
    flags[argv[0]](argv[1]);
    argv = argv.slice(2);
  }
  if (argv.length !== 1) {
    process.stderr.write('Usage: node check-spec.mjs [--template <templates.md>] [--require "A,B"] [--criteria "Name"] <spec.md|->\n');
    return EXIT_USAGE;
  }
  let text;
  let sections;
  try {
    sections = parseTemplate(readFileSync(templatePath, "utf8"));
    // File descriptor 0 is stdin: the skill pipes the spec in through a heredoc.
    text = readFileSync(argv[0] === "-" ? 0 : argv[0], "utf8");
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    return EXIT_USAGE;
  }
  const errors = checkSpec(text, sections, opts);
  if (errors.length === 0) {
    process.stdout.write("PASS\n");
    return 0;
  }
  process.stdout.write(`FAIL (${errors.length})\n${errors.map((e) => `- ${e}`).join("\n")}\n`);
  return EXIT_FAIL;
}

// Run only when executed directly, not when imported (e.g. by a test).
// realpathSync: import.meta.url is already resolved, argv[1] may be a symlink.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  process.exit(main(process.argv.slice(2)));
}
