#!/usr/bin/env node
/**
 * Structure check for a generated DESIGN.md.
 *
 * Compares the document against the fenced template in
 * references/design-md-template.md:
 *   - the title and every `##`/`###` section, in the template's order. The
 *     `###` examples under "Component Library Details" are not required: that
 *     section holds whatever library the project uses
 *   - no section empty: one the project lacks says "Not configured"
 *   - each table keeps the template's header row and column count, with no
 *     placeholder (`...`, `#...`) or empty cell
 *   - colors in the Color System tables are lowercase hex
 *   - the labelled bullets (`- **Strategy:** ...`) keep their label and have a value
 *   - "Rules for AI Agents" is a numbered list counting 1, 2, 3...
 *   - no template comment (`<!-- e.g., ... -->`) left behind
 *
 * Writes nothing. Prints "PASS" or the list of differences.
 * Uses Node built-ins only.
 *
 * Usage:
 *   node check-design-md.mjs --template <path> <DESIGN.md|->
 *
 * Exit codes: 0 pass · 1 differences found · 2 usage.
 */

import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;

/** `##` sections whose `###` children are examples, not requirements. */
const FREE_CHILDREN = ["Component Library Details"];
/** Sections whose tables hold colors. */
const COLOR_SECTION = "Color System";
const RULES_SECTION = "Rules for AI Agents";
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
 * inside code fences. `parent` is the title of the enclosing `##` section.
 *
 * @returns {{level: number, title: string, body: string, parent: string}[]}
 */
export function parseSections(text) {
  const out = [];
  let cur = { level: 0, title: "", body: [], parent: "" };
  let parent = "";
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
      const level = h[1].length;
      const title = norm(h[2]);
      if (level <= 2) parent = level === 2 ? title : "";
      cur = { level, title, body: [], parent };
    } else cur.body.push(line);
  }
  out.push(cur);
  return out.map((s) => ({ ...s, body: s.body.join("\n") }));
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

/** `- **Label:** value` bullets of the text: label to value. */
function labelled(text) {
  const out = new Map();
  for (const m of visible(text).matchAll(/^- \*\*([^*]+):\*\*[ \t]*(.*)$/gm))
    out.set(m[1], m[2].trim());
  return out;
}

/**
 * @param {string} docText the generated DESIGN.md
 * @param {string} templateText contents of references/design-md-template.md
 * @returns {string[]} differences; empty when the document passes
 */
export function checkDesignMd(docText, templateText) {
  const tpl = parseSections(fencedBlock(templateText)).filter(
    (s) => s.level >= 1 && !(s.level > 2 && FREE_CHILDREN.includes(s.parent)),
  );
  const doc = parseSections(docText);
  const errors = [];

  let pos = 1;
  tpl.forEach((t) => {
    const mark = "#".repeat(t.level);
    const same = (d) => d.level === t.level && d.title === t.title;
    const at = doc.findIndex((d, i) => i >= pos && same(d));
    if (at === -1) {
      errors.push(
        doc.some(same) ? `"${mark} ${t.title}" is out of order` : `missing "${mark} ${t.title}"`,
      );
      return;
    }
    pos = at + 1;
    const d = doc[at];
    if (!visible(d.body) && !(doc[at + 1]?.level > t.level))
      errors.push(`"${t.title}" is empty (write "Not configured" if the project has none)`);

    // Tables.
    const head = tableRows(t.body)[0];
    if (head) {
      const rows = tableRows(d.body);
      const h = rows.findIndex((r) => r.join("|") === head.join("|"));
      if (h === -1) errors.push(`"${t.title}": table header must be "| ${head.join(" | ")} |"`);
      else
        rows.slice(h + 1).forEach((r) => {
          const row = `"${r.join(" | ").slice(0, 40)}"`;
          if (r.length !== head.length)
            errors.push(`"${t.title}": row ${row} must have ${head.length} cells`);
          else if (r.some((c) => c === "" || c === "..." || c.includes("#...")))
            errors.push(`"${t.title}": row ${row} has an empty or placeholder cell`);
          if (t.parent === COLOR_SECTION || t.title === COLOR_SECTION)
            for (const hex of r.join(" ").match(/#[0-9a-fA-F]{3,8}\b/g) ?? [])
              if (/[A-F]/.test(hex)) errors.push(`"${t.title}": ${hex} must be lowercase hex`);
        });
    }

    // Labelled bullets.
    const have = labelled(d.body);
    for (const label of labelled(t.body).keys())
      if (!have.get(label)) errors.push(`"${t.title}": "- **${label}:**" is missing or has no value`);

    // Numbered rules.
    if (t.title === RULES_SECTION) {
      const nums = [...visible(d.body).matchAll(/^\s*(\d+)\.\s+\S/gm)].map((m) => Number(m[1]));
      if (!nums.length || nums.some((n, i) => n !== i + 1))
        errors.push(`"${t.title}" must be a numbered list counting 1, 2, 3...`);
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
  if (argv.length !== 3 || argv[0] !== "--template") {
    process.stderr.write("Usage: node check-design-md.mjs --template <path> <DESIGN.md|->\n");
    return EXIT_USAGE;
  }
  let errors;
  try {
    const templateText = readFileSync(argv[1], "utf8");
    // File descriptor 0 is stdin: the skill pipes the document in through a heredoc.
    const docText = readFileSync(argv[2] === "-" ? 0 : argv[2], "utf8");
    errors = checkDesignMd(docText, templateText);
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
