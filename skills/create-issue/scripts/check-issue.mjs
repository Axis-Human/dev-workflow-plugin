#!/usr/bin/env node
/**
 * Structure check for one rendered GitHub issue body.
 *
 * Compares the body against the issue template the skill loaded (the
 * project's `.github/ISSUE_TEMPLATE/` file or `templates/issue_template.md`)
 * so every issue has the same structure on every run:
 *   - a `# <title>` first line that is not the template's placeholder
 *   - every template section present, in the template's order, none added or repeated
 *   - every section non-empty (a section the template calls optional or
 *     "not obligatory" may be left out, but not left empty)
 *   - "Steps to Reproduce" as a numbered list 1, 2, 3, … with no empty step
 *   - no placeholder or template comment left behind
 *   - the closing footer: a `---` line, then `**ClickUp Task:** <link>`
 *
 * Fenced and inline code is ignored by the placeholder check.
 * Writes nothing. Prints "PASS" or the list of differences.
 * Uses Node built-ins only.
 *
 * Usage:
 *   node check-issue.mjs --template <path> <issue.md|->
 *
 * Exit codes: 0 pass · 1 differences found · 2 usage.
 */

import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;

const FENCE = /^\s*```/;
const HEADING = /^(#{1,6}) (.+?)\s*$/;
const FOOTER = /^\*\*ClickUp Task:\*\* (.+)$/;
/** Words in a template section that mark it as not required. */
const OPTIONAL = /\b(optional|not obligatory)\b/i;
const STEPS_HEADING = /steps to reproduce/i;
/** Placeholders the skill's own shape uses, plus `{name}`. */
const PLACEHOLDER = /\{[^{}\n]+\}|<(?:step|task url|github issue url|issue title)>/i;

/** `♻️` and `♻` print the same: drop the emoji variation selector before comparing. */
const norm = (s) => s.replace(/️/g, "").trim();

/**
 * Splits markdown into its `##`+ sections. `#` lines are titles, not sections.
 * Headings inside code fences are text.
 *
 * @param {string} markdown
 * @returns {{ head: string[], sections: { heading: string, lines: string[] }[] }}
 *   `head` is everything before the first section.
 */
export function parseSections(markdown) {
  const head = [];
  const sections = [];
  let inFence = false;
  for (const line of markdown.replace(/\r\n/g, "\n").split("\n")) {
    if (FENCE.test(line)) inFence = !inFence;
    const h = !inFence && HEADING.exec(line);
    if (h && h[1].length > 1) {
      sections.push({ heading: norm(line), lines: [] });
      continue;
    }
    (sections.at(-1)?.lines ?? head).push(line);
  }
  return { head, sections };
}

/** Removes a leading `---` front matter block (GitHub issue templates have one). */
const stripFrontMatter = (t) => t.replace(/^﻿?---\n[\s\S]*?\n---\n/, "");

/** Text with fenced and inline code removed, for the placeholder check. */
function withoutCode(lines) {
  let inFence = false;
  return lines
    .filter((l) => (FENCE.test(l) ? ((inFence = !inFence), false) : !inFence))
    .join("\n")
    .replace(/`[^`\n]*`/g, "");
}

/**
 * @param {{ issueText: string, templateText: string }} input
 * @returns {string[]} differences; empty when the body follows the template
 */
export function checkIssue({ issueText, templateText }) {
  const errors = [];
  const template = parseSections(stripFrontMatter(templateText.replace(/\r\n/g, "\n")));
  const expected = template.sections.map((s) => ({
    heading: s.heading,
    optional: OPTIONAL.test(`${s.heading}\n${s.lines.join("\n")}`),
  }));

  // Footer: `---` then the ClickUp link, last in the body.
  const lines = issueText.replace(/\r\n/g, "\n").split("\n");
  const trim = () => {
    while (lines.length && !lines.at(-1).trim()) lines.pop();
  };
  trim();
  const footer = FOOTER.exec((lines.at(-1) ?? "").trim());
  if (!footer) {
    errors.push('last line must be "**ClickUp Task:** <link>"');
  } else {
    lines.pop();
    if (!/^https?:\/\/\S+$/.test(footer[1]))
      errors.push(`ClickUp Task must be a link, got "${footer[1]}"`);
    trim();
    if (lines.at(-1)?.trim() === "---") lines.pop();
    else errors.push('the ClickUp footer must be preceded by a "---" line');
  }

  const title = lines.find((l) => l.trim()) ?? "";
  if (!/^# \S/.test(title)) errors.push(`first line must be "# <issue title>", got "${title.slice(0, 60)}"`);
  else if (/^# \[?issue title\]?$/i.test(title)) errors.push("the title is still the template placeholder");

  const { sections } = parseSections(lines.join("\n"));
  const seen = new Set();
  for (const s of sections) {
    if (!expected.some((e) => e.heading === s.heading)) errors.push(`unexpected section "${s.heading}"`);
    else if (seen.has(s.heading)) errors.push(`section "${s.heading}" is repeated`);
    seen.add(s.heading);
  }
  for (const e of expected)
    if (!e.optional && !seen.has(e.heading)) errors.push(`missing section "${e.heading}"`);

  const order = sections.map((s) => expected.findIndex((e) => e.heading === s.heading)).filter((i) => i >= 0);
  if (order.some((v, i) => i && v < order[i - 1])) errors.push("sections are out of the template's order");

  for (const s of sections) {
    if (!s.lines.some((l) => l.trim())) errors.push(`section "${s.heading}" is empty`);
    if (PLACEHOLDER.test(withoutCode(s.lines)) || /<!--/.test(withoutCode(s.lines)))
      errors.push(`section "${s.heading}" still has a placeholder or template comment`);
    if (STEPS_HEADING.test(s.heading)) errors.push(...checkSteps(s));
  }
  if (PLACEHOLDER.test(withoutCode([title]))) errors.push("the title still has a placeholder");
  return errors;
}

/** Steps must be `1. x`, `2. y`, … from 1, each with text. Indented lines and code continue a step. */
function checkSteps(section) {
  const errors = [];
  let n = 0;
  for (const line of section.lines) {
    const m = /^(\d+)\.\s*(.*)$/.exec(line);
    if (!m) continue;
    n++;
    if (Number(m[1]) !== n) errors.push(`step ${m[1]} should be numbered ${n}`);
    if (!m[2].trim()) errors.push(`step ${n} is empty`);
  }
  if (n === 0) errors.push(`"${section.heading}" needs numbered steps (1. …)`);
  return errors;
}

function parseArgs(argv) {
  let template;
  let file;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--template") template = argv[++i];
    else if (argv[i].startsWith("--") || file !== undefined) throw new Error(`unexpected argument "${argv[i]}"`);
    else file = argv[i];
  }
  if (!template) throw new Error("--template <path> is required");
  if (file === undefined) throw new Error("an issue file (or -) is required");
  return { template, file };
}

/**
 * @param {string[]} argv
 * @returns {number} 0 pass, `EXIT_FAIL` differences found, `EXIT_USAGE` bad arguments or unreadable file.
 */
export function main(argv) {
  let issueText;
  let templateText;
  try {
    const opts = parseArgs(argv);
    templateText = readFileSync(opts.template, "utf8");
    if (parseSections(templateText).sections.length === 0) throw new Error("the template has no sections");
    // File descriptor 0 is stdin: the skill pipes the body in through a heredoc.
    issueText = readFileSync(opts.file === "-" ? 0 : opts.file, "utf8");
  } catch (err) {
    process.stderr.write(`${err.message}\nUsage: node check-issue.mjs --template <path> <issue.md|->\n`);
    return EXIT_USAGE;
  }
  const errors = checkIssue({ issueText, templateText });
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
