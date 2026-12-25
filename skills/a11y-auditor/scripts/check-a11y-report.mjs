#!/usr/bin/env node
/**
 * Format check for an accessibility audit report.
 *
 * Compares the report against the fenced format in references/report-format.md:
 *   - the title and every section heading, in the template's order (emoji are ignored)
 *   - the header fields (Environment, Conformance Level, Files / Components
 *     Reviewed) with a value the template allows, and no `<placeholder>` left
 *   - the Violations and Warnings tables keep the template's header and column
 *     count; each row has a WCAG 2.2 criterion id (`1.4.3`) that exists, a Level
 *     (A, AA or AAA) that is the criterion's own level and not above the
 *     report's Conformance Level, and no empty cell; the template's example row
 *     is not left in
 *   - the Summary counts equal the rows and bullets listed, and Overall is
 *     "Fails" with violations and "Passes" without, at the Conformance Level
 *   - Recommended Next Steps is a numbered list counting 1, 2, 3... (required
 *     when there are violations or warnings)
 *
 * Not checked: the impact ordering of the violations, and whether a finding is
 * true. Writes nothing. Prints "PASS" or the list of differences.
 * Uses Node built-ins only.
 *
 * Usage:
 *   node check-a11y-report.mjs --template <path> <report.md|->
 *
 * Exit codes: 0 pass · 1 differences found · 2 usage.
 */

import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;

/**
 * WCAG 2.2 success criteria by level. The template cannot express this, so it
 * is fixed here (4.1.1 Parsing was removed in 2.2).
 */
const WCAG = {
  A: "1.1.1 1.2.1 1.2.2 1.2.3 1.3.1 1.3.2 1.3.3 1.4.1 1.4.2 2.1.1 2.1.2 2.1.4 2.2.1 2.2.2 2.3.1 2.4.1 2.4.2 2.4.3 2.4.4 2.5.1 2.5.2 2.5.3 2.5.4 3.1.1 3.2.1 3.2.2 3.2.6 3.3.1 3.3.2 3.3.7 4.1.2",
  AA: "1.2.4 1.2.5 1.3.4 1.3.5 1.4.3 1.4.4 1.4.5 1.4.10 1.4.11 1.4.12 1.4.13 2.4.5 2.4.6 2.4.7 2.4.11 2.5.7 2.5.8 3.1.2 3.2.3 3.2.4 3.3.3 3.3.4 3.3.8 4.1.3",
  AAA: "1.2.6 1.2.7 1.2.8 1.2.9 1.3.6 1.4.6 1.4.7 1.4.8 1.4.9 2.1.3 2.2.3 2.2.4 2.2.5 2.2.6 2.3.2 2.3.3 2.4.8 2.4.9 2.4.10 2.4.12 2.4.13 2.5.5 2.5.6 3.1.3 3.1.4 3.1.5 3.1.6 3.2.5 3.3.5 3.3.6 3.3.9",
};
const LEVEL_OF = new Map(
  Object.entries(WCAG).flatMap(([level, ids]) => ids.split(" ").map((id) => [id, level])),
);
const OVERALL = /^(Fails|Passes) Level (\S+)$/;
const NONE = /^(none|n\/a|-|—)\.?$/i;
const TABLE_SECTIONS = ["Violations", "Warnings (manual verification needed)"];
const PLACEHOLDER = /<[a-z][a-z ]*>/g;

const norm = (s) => s.replace(/️/g, "").replace(/\s+/g, " ").trim();
/** Heading text without its leading emoji. */
const bare = (s) => norm(s).replace(/^[^\p{L}\p{N}]+/u, "");
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

/** Splits markdown into headings and the text under each; index 0 precedes the first heading. */
export function parseSections(text) {
  const out = [];
  let cur = { level: 0, title: "", body: [] };
  for (const line of text.replace(/\r\n/g, "\n").split("\n")) {
    const h = /^(#{1,6}) +(.+?) *#*$/.exec(line);
    if (h) {
      out.push(cur);
      cur = { level: h[1].length, title: norm(h[2]), body: [] };
    } else cur.body.push(line);
  }
  out.push(cur);
  return out.map((s) => ({ ...s, body: s.body.join("\n") }));
}

/** Cells of every markdown table row (`| a | b |`) in the text, header first. */
function tableRows(text) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("|"))
    .map((l) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()))
    .filter((cells) => !cells.every((c) => /^:?-+:?$/.test(c)));
}

/** `**Label:** value` lines of the text: label to value. */
function fields(text) {
  const out = new Map();
  for (const m of text.matchAll(/^(?:- )?\*\*([^*]+):\*\*[ \t]*(.*)$/gm)) out.set(m[1], m[2].trim());
  return out;
}

/** Regex for one allowed value of a template field; `<x>` stands for any text. */
const allowed = (alt) =>
  new RegExp(`^${alt.split(/<[^>]+>/).map(escapeRe).join(".+")}$`);

/**
 * @param {string} docText the audit report
 * @param {string} templateText contents of references/report-format.md
 * @returns {string[]} differences; empty when the report passes
 */
export function checkA11yReport(docText, templateText) {
  const tplText = fencedBlock(templateText);
  const tpl = parseSections(tplText);
  const doc = parseSections(docText);
  const errors = [];

  // Sections: presence and order.
  const at = new Map(); // bare title -> doc index
  let pos = 1;
  for (const t of tpl.slice(1)) {
    const same = (d) => d.level === t.level && bare(d.title) === bare(t.title);
    const i = doc.findIndex((d, k) => k >= pos && same(d));
    if (i === -1)
      errors.push(
        doc.some(same)
          ? `"${t.title}" is out of order`
          : `missing "${"#".repeat(t.level)} ${t.title}"`,
      );
    else {
      pos = i + 1;
      at.set(bare(t.title), i);
    }
  }
  const body = (title) => (at.has(title) ? doc[at.get(title)].body : "");
  const tplBody = (title) => tpl.find((t) => bare(t.title) === title)?.body ?? "";

  // Header fields: the title section's own lines.
  const tplHead = fields(tpl[1].body);
  const head = fields(doc[at.get(bare(tpl[1].title)) ?? 1]?.body ?? "");
  for (const [label, value] of tplHead) {
    const alts = value.split(" | ").map(allowed);
    const got = head.get(label);
    if (!got) errors.push(`"${label}" is missing or has no value`);
    else if (!alts.some((re) => re.test(got)))
      errors.push(`"${label}" must be one of "${value}", got "${got}"`);
  }
  const levels = (tplHead.get("Conformance Level") ?? "").split(" | ");
  const target = head.get("Conformance Level");

  // Tables.
  const counts = {};
  for (const name of TABLE_SECTIONS) {
    const label = name.split(" ")[0];
    const tplRows = tableRows(tplBody(name));
    const rows = tableRows(body(name));
    if (!at.has(name)) continue;
    const h = rows.findIndex((r) => r.join("|") === tplRows[0].join("|"));
    if (h === -1) {
      errors.push(`${label}: table header must be "| ${tplRows[0].join(" | ")} |"`);
      continue;
    }
    const data = rows.slice(h + 1);
    counts[label] = data.length;
    for (const r of data) {
      const row = `"${r.join(" | ").slice(0, 40)}"`;
      if (r.length !== tplRows[0].length) {
        errors.push(`${label}: row ${row} must have ${tplRows[0].length} cells`);
        continue;
      }
      if (tplRows.slice(1).some((ex) => ex.join("|") === r.join("|")))
        errors.push(`${label}: the template's example row is still there`);
      if (r.some((c) => c === "")) errors.push(`${label}: row ${row} has an empty cell`);
      const ids = r[0].split(/[\s,;/]+/).filter(Boolean);
      const unknown = ids.filter((id) => !LEVEL_OF.has(id));
      if (!ids.length || unknown.length)
        errors.push(`${label}: "${unknown.join(", ") || r[0]}" is not a WCAG 2.2 criterion id like 1.4.3`);
      else if (!ids.some((id) => LEVEL_OF.get(id) === r[1]))
        errors.push(`${label}: ${r[0]} is Level ${ids.map((id) => LEVEL_OF.get(id)).join("/")}, not "${r[1]}"`);
      if (!levels.includes(r[1])) errors.push(`${label}: Level "${r[1]}" must be one of ${levels.join(", ")}`);
      else if (target && levels.includes(target) && levels.indexOf(r[1]) > levels.indexOf(target))
        errors.push(`${label}: ${r[0]} is Level ${r[1]}, above the report's Conformance Level ${target}`);
    }
  }

  // Passed bullets and Summary.
  const passed = body("Passed")
    .split("\n")
    .filter((l) => /^\s*[-*] \S/.test(l) && !NONE.test(l.replace(/^\s*[-*] /, "").trim())).length;
  counts.Passed = passed;
  const summary = fields(body("Summary"));
    for (const l of ["Violations", "Warnings", "Passed"]) {
    const v = summary.get(l);
    if (!at.has("Summary")) break;
    if (v === undefined) errors.push(`Summary: "- **${l}:**" is missing`);
    else if (!/^\d+$/.test(v)) errors.push(`Summary: ${l} must be a number, got "${v}"`);
    else if (counts[l] !== undefined && Number(v) !== counts[l])
      errors.push(`Summary: ${l} says ${v} but ${counts[l]} are listed`);
  }
  if (at.has("Summary")) {
    const m = OVERALL.exec(summary.get("Overall") ?? "");
    if (!m) errors.push(`Summary: Overall must look like "Fails Level AA" or "Passes Level AA"`);
    else {
      if (target && m[2] !== target)
        errors.push(`Summary: Overall is at Level ${m[2]} but Conformance Level is ${target}`);
      if (counts.Violations !== undefined && (m[1] === "Fails") !== (counts.Violations > 0))
        errors.push(`Summary: Overall "${m[1]}" does not match ${counts.Violations} violation(s)`);
    }
  }

  // Next steps.
  if (at.has("Recommended Next Steps")) {
    const nums = [...body("Recommended Next Steps").matchAll(/^\s*(\d+)\.\s+\S/gm)].map((m) => Number(m[1]));
    const owed = (counts.Violations ?? 0) + (counts.Warnings ?? 0) > 0;
    if ((owed && !nums.length) || nums.some((n, i) => n !== i + 1))
      errors.push("Recommended Next Steps must be a numbered list counting 1, 2, 3...");
  }

  // Placeholders copied from the template.
  for (const p of new Set(tplText.match(PLACEHOLDER) ?? []))
    if (docText.includes(p)) errors.push(`placeholder ${p} left behind`);
  return errors;
}

/**
 * @param {string[]} argv
 * @returns {number} 0 pass, `EXIT_FAIL` differences found, `EXIT_USAGE` bad arguments or unreadable file.
 */
export function main(argv) {
  if (argv.length !== 3 || argv[0] !== "--template") {
    process.stderr.write("Usage: node check-a11y-report.mjs --template <path> <report.md|->\n");
    return EXIT_USAGE;
  }
  let errors;
  try {
    const templateText = readFileSync(argv[1], "utf8");
    // File descriptor 0 is stdin: the skill pipes the report in through a heredoc.
    const docText = readFileSync(argv[2] === "-" ? 0 : argv[2], "utf8");
    errors = checkA11yReport(docText, templateText);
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
