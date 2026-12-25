#!/usr/bin/env node
/**
 * Structure check for a generated AGENTS.md.
 *
 * Compares the document against the fenced template in
 * references/agents-md-template.md:
 *   - the title and every `##` section, in the template's order
 *   - the `###` stack subsections are optional (the skill leaves out what it
 *     cannot verify); when present they are not checked further
 *   - no required section empty (a section made only of subsections counts as filled)
 *   - no template comment (`<!-- e.g., ... -->`) left behind
 *   - Environment Variables lists keys only: a `KEY=value` line fails
 *
 * Writes nothing. Prints "PASS" or the list of differences.
 * Uses Node built-ins only.
 *
 * Usage:
 *   node check-agents-md.mjs --template <path> <AGENTS.md|->
 *
 * Exit codes: 0 pass · 1 differences found · 2 usage.
 */

import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;

/** Sections deeper than this level are optional. */
const MAX_REQUIRED_LEVEL = 2;
/** `KEY=value` with a non-empty value, as a bullet or a code line. */
const ENV_VALUE = /^\s*(?:[-*]\s*)?`?([A-Z][A-Z0-9_]*)`?\s*=\s*[^\s`]/;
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

const norm = (s) => s.replace(/️/g, "").replace(/\s+/g, " ").trim();
const visible = (text) => stripComments(text).trim();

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
 * inside code fences (shell comments).
 *
 * @returns {{level: number, title: string, body: string, line: number}[]}
 */
export function parseSections(text) {
  const out = [];
  let cur = { level: 0, title: "", body: [], line: 0 };
  let fence = null;
  text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .forEach((line, i) => {
      const f = /^\s*(`{3,}|~{3,})/.exec(line);
      if (fence) {
        if (f && f[1].startsWith(fence) && line.trim() === f[1]) fence = null;
        cur.body.push(line);
        return;
      }
      if (f) {
        fence = f[1];
        cur.body.push(line);
        return;
      }
      const h = /^(#{1,6}) +(.+?) *#*$/.exec(line);
      if (h) {
        out.push(cur);
        cur = { level: h[1].length, title: norm(h[2]), body: [], line: i + 1 };
      } else cur.body.push(line);
    });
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

/**
 * @param {string} docText the generated AGENTS.md
 * @param {string} templateText contents of references/agents-md-template.md
 * @returns {string[]} differences; empty when the document passes
 */
export function checkAgentsMd(docText, templateText) {
  const tpl = parseSections(fencedBlock(templateText)).filter(
    (s) => s.level >= 1 && s.level <= MAX_REQUIRED_LEVEL,
  );
  const doc = parseSections(docText);
  const errors = [];

  let pos = 0;
  tpl.forEach((t) => {
    const same = (d) => d.level === t.level && d.title === t.title;
    const at = doc.findIndex((d, i) => i >= pos && same(d));
    if (at === -1) {
      errors.push(
        doc.some(same)
          ? `"${"#".repeat(t.level)} ${t.title}" is out of order`
          : `missing "${"#".repeat(t.level)} ${t.title}"`,
      );
      return;
    }
    pos = at + 1;
    const next = doc[at + 1];
    const container = next && next.level > t.level;
    if (!visible(doc[at].body) && !container)
      errors.push(`"${t.title}" is empty`);
    if (t.title === "Environment Variables")
      for (const line of subtree(doc, at).split("\n")) {
        const m = ENV_VALUE.exec(line);
        if (m) errors.push(`"${m[1]}" has a value; list keys only`);
      }
  });

  const tplComments = new Set((templateText.match(COMMENT) ?? []).map(norm));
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
  const usage = "Usage: node check-agents-md.mjs --template <path> <AGENTS.md|->\n";
  if (argv.length !== 3 || argv[0] !== "--template") {
    process.stderr.write(usage);
    return EXIT_USAGE;
  }
  let errors;
  try {
    const templateText = readFileSync(argv[1], "utf8");
    // File descriptor 0 is stdin: the skill pipes the document in through a heredoc.
    const docText = readFileSync(argv[2] === "-" ? 0 : argv[2], "utf8");
    errors = checkAgentsMd(docText, templateText);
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
