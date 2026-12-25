#!/usr/bin/env node
/**
 * Structure check for a generated README.md.
 *
 * Compares the README against the fenced template in
 * references/readme-template.md:
 *   - every section heading, in the template's order (emoji are ignored)
 *   - the centered header block and its nav links, each pointing at a real heading
 *   - the Contribution and Contact sections emitted verbatim: every fixed line is
 *     there and each contact line keeps its label
 *   - the Useful Commands table keeps the template's header row and column count
 *   - no section empty (a `<!-- TODO: fill in -->` counts as filled: the skill
 *     marks unavailable data that way)
 *   - no template placeholder (`<project-name>`, `<dev command>`, ...) and no
 *     template comment left behind
 *
 * Writes nothing. Prints "PASS" or the list of differences.
 * Uses Node built-ins only.
 *
 * Usage:
 *   node check-readme.mjs --template <path> <README.md|->
 *
 * Exit codes: 0 pass · 1 differences found · 2 usage.
 */

import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;

/** Sections whose template lines are emitted verbatim (matched without their emoji). */
const VERBATIM = ["Contribution", "Contact"];
/** The one section that holds the commands table. */
const COMMANDS = "Useful Commands";
const COMMENT = /<!--[\s\S]*?-->/g;
/** Removes HTML comments until none is left, so a nested one cannot leave a new "<!--" behind. */
export const stripComments = (text, keep = () => "") => {
  let prev;
  do {
    prev = text;
    text = text.replace(COMMENT, keep);
  } while (text !== prev);
  return text;
};
/** `<placeholder>`: any angle-bracket token that is not a real HTML tag of the template. */
const PLACEHOLDER = /<(?!\/?(?:div|h3|a|span|img|br)[\s>/])[^<>\n]+>/g;
const HAS_PLACEHOLDER = new RegExp(PLACEHOLDER.source);

const norm = (s) => s.replace(/️/g, "").replace(/\s+/g, " ").trim();
/** Heading text without its leading emoji. */
const bare = (s) => norm(s).replace(/^[^\p{L}\p{N}]+/u, "");
/** Drops comments except the TODO markers the skill leaves for missing data. */
const visible = (text) =>
  stripComments(text, (c) => (/TODO/.test(c) ? c : "")).trim();
/** GitHub's anchor for a heading: lowercase, symbols removed, spaces to hyphens. */
const slug = (title) =>
  norm(title).toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/ /g, "-");

/** Inner text of the first fenced block of the template file. */
export function fencedBlock(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const start = lines.findIndex((l) => /^`{3,}/.test(l));
  if (start === -1) throw new Error("template has no fenced block");
  const fence = /^(`+)/.exec(lines[start])[1];
  const end = lines.findIndex((l, i) => i > start && l.trim() === fence);
  if (end === -1) throw new Error("template fenced block is not closed");
  return lines.slice(start + 1, end).join("\n");
}

/**
 * Splits markdown into headings and the text under each, ignoring `#` lines
 * inside code fences. Index 0 is the text before the first heading.
 *
 * @returns {{level: number, title: string, body: string}[]}
 */
export function parseSections(text) {
  const out = [];
  let cur = { level: 0, title: "", body: [] };
  let fence = null;
  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const f = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence) {
      if (f && f[1].startsWith(fence) && line.trim() === f[1]) fence = null;
      cur.body.push(line);
      continue;
    }
    if (f) {
      fence = f[1];
      cur.body.push(line);
      continue;
    }
    const h = /^(#{1,6}) +(.+?) *#*$/.exec(line);
    if (h) {
      out.push(cur);
      cur = { level: h[1].length, title: norm(h[2]), body: [] };
    } else cur.body.push(line);
  }
  out.push(cur);
  return out.map((s) => ({ ...s, body: s.body.join("\n") }));
}

/** Text of section `i` and everything nested under it. */
function subtree(secs, i) {
  let text = secs[i].body;
  for (let j = i + 1; j < secs.length && secs[j].level > secs[i].level; j++)
    text += "\n" + secs[j].body;
  return text;
}

/** Cells of every markdown table row (`| a | b |`) in the text, header first. */
function tableRows(text) {
  return visible(text)
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("|"))
    .map((l) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()))
    .filter((cells) => !cells.every((c) => /^:?-+:?$/.test(c)));
}

/**
 * @param {string} docText the generated README.md
 * @param {string} templateText contents of references/readme-template.md
 * @returns {string[]} differences; empty when the README passes
 */
export function checkReadme(docText, templateText) {
  const tplText = fencedBlock(templateText);
  const tplSecs = parseSections(tplText);
  const doc = parseSections(docText);
  const errors = [];

  // Headings, order, content.
  const matched = new Map(); // template index -> doc index
  let pos = 1;
  tplSecs.forEach((t, ti) => {
    if (t.level === 0) return;
    const same = (d) => d.level === t.level && bare(d.title) === bare(t.title);
    const at = doc.findIndex((d, i) => i >= pos && same(d));
    if (at === -1) {
      errors.push(
        doc.some(same)
          ? `"${t.title}" is out of order`
          : `missing "${"#".repeat(t.level)} ${t.title}"`,
      );
      return;
    }
    pos = at + 1;
    matched.set(ti, at);
    if (!visible(doc[at].body) && !(doc[at + 1]?.level > t.level))
      errors.push(`"${t.title}" is empty`);
  });

  // Header block and nav links.
  if (!/^\s*<div align="center">/.test(doc[0].body))
    errors.push('the README must open with the centered header block (<div align="center">)');
  if (!doc[0].body.includes("</div>")) errors.push("the header block is not closed (</div>)");
  const anchors = new Set(doc.slice(1).map((d) => slug(d.title)));
  const wanted = [...tplText.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  const present = [...docText.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  for (const a of wanted)
    if (!present.includes(a)) errors.push(`nav link "#${a}" is missing`);
  for (const a of present)
    if (!anchors.has(a)) errors.push(`nav link "#${a}" does not match any heading`);

  // Verbatim sections: fixed lines present, labelled lines keep their label.
  tplSecs.forEach((t, ti) => {
    if (!VERBATIM.includes(bare(t.title)) || !matched.has(ti)) return;
    const have = subtree(doc, matched.get(ti)).split("\n").map(norm);
    for (const line of stripComments(subtree(tplSecs, ti)).split("\n").map(norm)) {
      if (!line) continue;
      if (HAS_PLACEHOLDER.test(line)) {
        const label = /^[^:<]+:/.exec(line)?.[0];
        if (label && !have.some((h) => h.startsWith(label) && h.length > label.length))
          errors.push(`${bare(t.title)}: "${label}" line is missing or empty`);
      } else if (!have.includes(line))
        errors.push(`${bare(t.title)}: fixed line changed or missing: "${line.slice(0, 60)}"`);
    }
  });

  // Commands table.
  const ti = tplSecs.findIndex((t) => bare(t.title) === COMMANDS);
  if (matched.has(ti)) {
    const head = tableRows(tplSecs[ti].body)[0];
    const rows = tableRows(doc[matched.get(ti)].body);
    if (!rows.length || rows[0].join("|") !== head.join("|"))
      errors.push(`${COMMANDS}: table header must be "| ${head.join(" | ")} |"`);
    else
      rows.slice(1).forEach((r) => {
        if (r.length !== head.length)
          errors.push(`${COMMANDS}: row "${r.join(" | ").slice(0, 50)}" must have ${head.length} cells`);
      });
  }

  // Leftovers.
  const cleanTpl = stripComments(tplText);
  for (const p of new Set(cleanTpl.match(PLACEHOLDER) ?? []))
    if (docText.includes(p)) errors.push(`placeholder ${p} left behind`);
  const tplComments = new Set((tplText.match(COMMENT) ?? []).map(norm));
  for (const c of docText.match(COMMENT) ?? [])
    if (tplComments.has(norm(c)))
      errors.push(`template comment left behind: ${norm(c).slice(0, 50)}`);
  return errors;
}

/**
 * @param {string[]} argv
 * @returns {number} 0 pass, `EXIT_FAIL` differences found, `EXIT_USAGE` bad arguments or unreadable file.
 */
export function main(argv) {
  if (argv.length !== 3 || argv[0] !== "--template") {
    process.stderr.write("Usage: node check-readme.mjs --template <path> <README.md|->\n");
    return EXIT_USAGE;
  }
  let errors;
  try {
    const templateText = readFileSync(argv[1], "utf8");
    // File descriptor 0 is stdin: the skill pipes the README in through a heredoc.
    const docText = readFileSync(argv[2] === "-" ? 0 : argv[2], "utf8");
    errors = checkReadme(docText, templateText);
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    return EXIT_USAGE;
  }
  if (errors.length === 0) {
    process.stdout.write("PASS\n");
    return 0;
  }
  process.stdout.write(
    `FAIL (${errors.length})\n${errors.map((e) => `- ${e}`).join("\n")}\n`,
  );
  return EXIT_FAIL;
}

// Run only when executed directly, not when imported (e.g. by a test).
// realpathSync: import.meta.url is already resolved, argv[1] may be a symlink.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  process.exit(main(process.argv.slice(2)));
}
