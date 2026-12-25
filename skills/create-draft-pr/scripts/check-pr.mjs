#!/usr/bin/env node
/**
 * Structure check for one rendered pull request body.
 *
 * Compares the body against the PR template the skill used (the project's
 * `pull_request_template.md` or `templates/pull_request_template.md`) so
 * every PR has the same structure on every run:
 *   - every template section present, in the template's order, none added,
 *     repeated or removed
 *   - every section non-empty (`<!-- TBD -->` is the allowed "no evidence" marker)
 *   - every `- Label: …` field of the template present; fields the template
 *     gives as `(Yes/No)` answered with Yes or No, the others non-empty
 *   - the first section's bullets start with one of the template's verbs
 *     (add, update, fix, …) followed by text
 *   - no placeholder (`{N}`, `(Yes/No)`) or template comment left behind, and
 *     no template guidance text (`> …` quotes, instruction prose) copied through
 *
 * Fenced and inline code is ignored by the placeholder check.
 * Writes nothing. Prints "PASS" or the list of differences.
 * Uses Node built-ins only.
 *
 * Usage:
 *   node check-pr.mjs --template <path> <pr-body.md|->
 *
 * Exit codes: 0 pass · 1 differences found · 2 usage.
 */

import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;

const FENCE = /^\s*```/;
const HEADING = /^(#{1,6}) (.+?)\s*$/;
/** `- Label: value`; the label may not start with `#` (a stray heading in a list). */
const FIELD = /^\s*- ([^#\s][^:]*?): ?(.*)$/;
const YES_NO = /\(Yes\/No\)/i;
const PLACEHOLDER = /\{[^{}\n]+\}|\(Yes\/No\)/i;
/** The one comment that is allowed: the skill's marker for content it has no evidence for. */
const TBD = "<!-- TBD -->";

/** `♻️` and `♻` print the same: drop the emoji variation selector before comparing. */
const norm = (s) => s.replace(/️/g, "").trim();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Splits markdown into its `##`+ sections. Headings inside code fences are text.
 *
 * @param {string} markdown
 * @returns {{ heading: string, lines: string[] }[]}
 */
export function parseSections(markdown) {
  const sections = [];
  let inFence = false;
  for (const line of markdown.replace(/\r\n/g, "\n").split("\n")) {
    if (FENCE.test(line)) inFence = !inFence;
    const h = !inFence && HEADING.exec(line);
    if (h && h[1].length > 1) sections.push({ heading: norm(line), lines: [] });
    else sections.at(-1)?.lines.push(line);
  }
  return sections;
}

/** Text with fenced and inline code removed, for the placeholder check. */
function withoutCode(lines) {
  let inFence = false;
  return lines
    .filter((l) => (FENCE.test(l) ? ((inFence = !inFence), false) : !inFence))
    .join("\n")
    .replace(/`[^`\n]*`/g, "");
}

/** Section text without HTML comments, except the TBD marker. */
const content = (lines) => {
  // Repeat until stable, so removing one comment cannot leave a new "<!--" behind.
  let text = lines.join("\n");
  let prev;
  do {
    prev = text;
    text = text.replace(/<!--[\s\S]*?-->/g, (c) => (c.replace(/\s+/g, " ") === TBD ? TBD : ""));
  } while (text !== prev);
  return text;
};

/**
 * @param {{ prText: string, templateText: string }} input
 * @returns {string[]} differences; empty when the body follows the template
 */
export function checkPr({ prText, templateText }) {
  const errors = [];
  const template = parseSections(templateText.replace(/^﻿?---\n[\s\S]*?\n---\n/, ""));
  const body = parseSections(prText);

  // Template text that is instructions, not content: `>` quotes and prose (not bullets or comments).
  const guidance = new Set(
    template
      .flatMap((s) => s.lines.map((l) => l.trim()))
      .filter((l) => l.length > 3 && !/^(-|#|<!--)/.test(l)),
  );
  // Verbs the first section's bullets must start with, from its bare `- verb` lines.
  const verbs = (template[0]?.lines ?? []).map((l) => /^- (\w+)\s*$/.exec(l)?.[1]).filter(Boolean);

  // Sections: same headings, same order, none repeated or added.
  const wanted = template.map((s) => s.heading);
  const got = body.map((s) => s.heading);
  for (const h of wanted) if (!got.includes(h)) errors.push(`missing section "${h}"`);
  for (const h of got) if (!wanted.includes(h)) errors.push(`unexpected section "${h}"`);
  for (const h of new Set(got)) if (got.filter((g) => g === h).length > 1) errors.push(`section "${h}" is repeated`);
  const order = got.map((h) => wanted.indexOf(h)).filter((i) => i >= 0);
  if (order.some((v, i) => i && v < order[i - 1])) errors.push("sections are out of the template's order");

  for (const section of body) {
    const tpl = template.find((t) => t.heading === section.heading);
    const where = `section "${section.heading}"`;
    if (!content(section.lines).trim()) errors.push(`${where} is empty`);
    const text = withoutCode(section.lines);
    if (PLACEHOLDER.test(text)) errors.push(`${where} still has a placeholder`);
    if (/<!--/.test(section.lines.join("\n").replace(/<!--\s*TBD\s*-->/g, "")))
      errors.push(`${where} still has a template comment`);
    for (const l of section.lines)
      if (guidance.has(l.trim())) errors.push(`${where} still has template text: "${l.trim().slice(0, 50)}"`);

    for (const line of tpl?.lines ?? []) {
      const f = FIELD.exec(line);
      if (!f) continue;
      const mine = section.lines.map((l) => new RegExp(`^\\s*- ${escapeRe(f[1])}: ?(.*)$`).exec(l)).find(Boolean);
      if (!mine) errors.push(`${where}: missing "- ${f[1]}:"`);
      else if (YES_NO.test(f[2])) {
        if (!/^(Yes|No)\b/.test(mine[1])) errors.push(`${where}: "${f[1]}" must be Yes or No, got "${mine[1]}"`);
      } else if (!mine[1].trim()) errors.push(`${where}: "${f[1]}" is empty`);
    }

    if (verbs.length && section.heading === template[0].heading) {
      const bullets = section.lines.filter((l) => /^- /.test(l));
      const ok = new RegExp(`^- (${verbs.join("|")})\\b\\s*\\S`, "i");
      if (!bullets.length) errors.push(`${where} needs bullets starting with ${verbs.join("/")}`);
      for (const b of bullets)
        if (!ok.test(b)) errors.push(`${where}: bullet must start with ${verbs.join("/")} and say what: "${b.slice(0, 50)}"`);
    }
  }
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
  if (file === undefined) throw new Error("a PR body file (or -) is required");
  return { template, file };
}

/**
 * @param {string[]} argv
 * @returns {number} 0 pass, `EXIT_FAIL` differences found, `EXIT_USAGE` bad arguments or unreadable file.
 */
export function main(argv) {
  let prText;
  let templateText;
  try {
    const opts = parseArgs(argv);
    templateText = readFileSync(opts.template, "utf8");
    if (parseSections(templateText).length === 0) throw new Error("the template has no sections");
    // File descriptor 0 is stdin: the skill pipes the body in through a heredoc.
    prText = readFileSync(opts.file === "-" ? 0 : opts.file, "utf8");
  } catch (err) {
    process.stderr.write(`${err.message}\nUsage: node check-pr.mjs --template <path> <pr-body.md|->\n`);
    return EXIT_USAGE;
  }
  const errors = checkPr({ prText, templateText });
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
