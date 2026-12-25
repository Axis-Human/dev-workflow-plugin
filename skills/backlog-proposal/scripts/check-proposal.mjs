#!/usr/bin/env node
/**
 * Format check for a rendered backlog proposal, before it is shown or published.
 *
 * Compares the proposal with templates/clickup/backlog_proposal_template.md
 * (read at runtime, so a template edit needs no code edit) and checks:
 *   - a title line (`# …`) and the "One-line summary" field, both filled
 *   - every `##` / `###` heading of the template, in order, none added or repeated
 *   - no placeholder left: `{…}`, `{{…}}`, `<…>` (so the opening comment must go too),
 *     `[...]`, `[what's missing]`, the template's "> Example:" hint; code spans are ignored
 *   - `⚠ MISSING:` always says what is missing
 *   - no empty section, and no empty cell in a table; each table keeps the
 *     template's first column header and its fixed rows (Design, Frontend, …, Total)
 *   - each "☐ … ☐ …" choice line keeps its options with exactly one ☑ (size, confidence, …)
 *   - Origin: a real YYYY-MM-DD date; affected-user severity Low/Medium/High
 *   - Evidence: at least one real source, or confidence `Low`
 *   - Validation hypothesis fully filled; at least one numbered open question per group
 *   - a Summary of 1 to 3 lines, as the last section
 *
 * Writes nothing. Prints "PASS" or the list of differences. Node built-ins only.
 *
 * Usage:
 *   node check-proposal.mjs --template <path> <proposal.md|->
 *
 * Exit codes: 0 pass · 1 differences found · 2 usage.
 */

import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;

/** Splits markdown into the title (first `# `) and its `##` / `###` sections. */
export function parse(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let title = null;
  const sections = [];
  let inFence = false;
  let inComment = false;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^```/.test(line)) inFence = !inFence;
    if (!inFence && line.includes("<!--")) inComment = true;
    const h = !inFence && !inComment && /^(#{1,3}) (.+)$/.exec(line);
    if (h && h[1] === "#" && title === null) title = h[2];
    else if (h && h[1] !== "#") sections.push({ level: h[1].length, name: h[2].trim(), lines: [] });
    else if (title !== null && sections.length) sections[sections.length - 1].lines.push(line);
    else if (title !== null) sections.preamble = [...(sections.preamble ?? []), line];
    if (inComment && line.includes("-->")) inComment = false;
  }
  return { title, sections, preamble: sections.preamble ?? [] };
}

const body = (s) => s.lines.filter((l) => l.trim() !== "" && l.trim() !== "---" && !/^>/.test(l.trim()));

/** Placeholders outside code, plus the template's leading comment. */
export function findPlaceholders(text) {
  const noCode = text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  return (
    noCode.match(
      /<!--|\{\{[^}\n]*\}\}|\{[^}\n]*\}|<[^>\n]+>|\[\s*(?:\.\.\.|…)\s*\]|\[what's missing\]/g,
    ) ?? []
  );
}

const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const isRow = (l) => /^\s*\|.*\|\s*$/.test(l);
const isDivider = (l) => /^\s*\|[\s:|-]+\|\s*$/.test(l);

/** `{header, rows}` of the first table in a section, or null. */
function table(s) {
  const t = s.lines.filter(isRow);
  if (t.length < 2) return null;
  return { header: cells(t[0]), rows: t.filter((l, i) => i > 0 && !isDivider(l)).map(cells) };
}

/**
 * @param {string} text the rendered proposal
 * @param {string} templateText backlog_proposal_template.md
 * @returns {string[]} differences; empty when the proposal follows the template
 */
export function checkProposal(text, templateText) {
  const errors = [];
  const doc = parse(text);
  const tpl = parse(templateText);

  if (!doc.title) errors.push('missing title line "# …"');
  const summaryLine = doc.preamble.find((l) => l.startsWith("**One-line summary:**"));
  if (!summaryLine) errors.push('missing "**One-line summary:** …" line');
  else if (summaryLine.replace("**One-line summary:**", "").trim() === "")
    errors.push('"One-line summary" is empty');

  const names = doc.sections.map((s) => s.name);
  let pos = 0;
  for (const s of tpl.sections) {
    const at = names.indexOf(s.name, pos);
    if (at !== -1) pos = at + 1;
    else
      errors.push(
        names.includes(s.name)
          ? `heading "${s.name}" is out of order`
          : `missing heading "${"#".repeat(s.level)} ${s.name}"`,
      );
  }
  const known = new Set(tpl.sections.map((s) => s.name));
  for (const n of names) if (!known.has(n)) errors.push(`heading "${n}" is not in the template`);
  for (const n of new Set(names.filter((n, i) => names.indexOf(n) !== i)))
    errors.push(`heading "${n}" appears twice`);

  for (const p of new Set(findPlaceholders(text))) errors.push(`placeholder left: ${p}`);
  for (const l of templateText.split("\n"))
    if (/^> Example:/.test(l) && text.includes(l.trim())) errors.push("the template's example hint was left in");
  if (/⚠ MISSING:?\s*($|\n)/.test(text)) errors.push('"⚠ MISSING:" must say what is missing');

  const get = (name) => doc.sections.find((s) => s.name === name);
  for (const ts of tpl.sections) {
    const s = get(ts.name);
    if (!s) continue;
    if (body(ts).length && body(s).length === 0) errors.push(`"${ts.name}" is empty`);

    const tt = table(ts);
    if (tt) {
      const t = table(s);
      if (!t) errors.push(`"${ts.name}" needs its table`);
      else {
        if (t.header[0] !== tt.header[0])
          errors.push(`"${ts.name}" table must start with the "${tt.header[0]}" column`);
        if (t.rows.length === 0) errors.push(`"${ts.name}" table has no rows`);
        if (t.rows.some((r) => r.length !== t.header.length || r.some((c) => c === "")))
          errors.push(`"${ts.name}" table has an empty cell`);
        for (const r of tt.rows)
          if (r[0] && !r[0].includes("{") && !t.rows.some((x) => x[0] === r[0]))
            errors.push(`"${ts.name}" table is missing the "${r[0].replace(/\*/g, "")}" row`);
      }
    }

    // Choice lines: same label and number of boxes, exactly one ticked.
    for (const tl of ts.lines.filter((l) => (l.match(/☐/g) ?? []).length >= 2)) {
      if (/^\s*[-*] /.test(tl)) continue;
      const prefix = tl.slice(0, tl.indexOf("☐")).trim();
      const line = s.lines.find((l) => l.trim().startsWith(prefix));
      const boxes = line ? (line.match(/[☐☑]/g) ?? []).length : 0;
      if (!line || boxes !== (tl.match(/☐/g) ?? []).length)
        errors.push(`"${ts.name}": missing choice line "${prefix.replace(/\*/g, "")}" with all its options`);
      else if ((line.match(/☑/g) ?? []).length !== 1)
        errors.push(`"${ts.name}": "${prefix.replace(/\*/g, "")}" needs exactly one ☑`);
    }
  }

  errors.push(...checkFields(get));
  const summary = get("Summary");
  if (summary) {
    const n = body(summary).length;
    if (n < 1 || n > 3) errors.push(`Summary must have 1 to 3 lines, has ${n}`);
    if (names.at(-1) !== "Summary") errors.push('"Summary" must be the last section');
  }
  return errors;
}

/** Rules the template cannot express. */
function checkFields(get) {
  const errors = [];
  const text = (n) => (get(n) ? get(n).lines.join("\n") : "");

  const origin = get("1. Origin");
  if (origin) {
    const by = /\*\*Proposed by:\*\* (\S.*)/.exec(text("1. Origin"));
    if (!by) errors.push('"Proposed by" is empty');
    const d = /\*\*Date:\*\* (\d{4}-\d{2}-\d{2})\s*$/m.exec(text("1. Origin"));
    if (!d || new Date(`${d[1]}T00:00:00Z`).toISOString().slice(0, 10) !== d[1])
      errors.push('Origin "Date" must be a real YYYY-MM-DD date');
  }

  const users = get("3. Affected users") && table(get("3. Affected users"));
  if (users)
    for (const r of users.rows)
      if (r[3] && !/^(Low|Medium|High)\b/.test(r[3].replace(/⚠ MISSING.*/, "Low")))
        errors.push(`Affected users: severity "${r[3]}" must be Low, Medium or High`);

  const ev = get("4. Evidence");
  if (ev) {
    const sources = ev.lines.filter(
      (l) => /^- \*\*[^*]+:\*\* \S/.test(l) && !/^- \*\*[^*]+:\*\*\s*(⚠ MISSING|—|-|n\/a|none)/i.test(l),
    );
    const conf = ev.lines.find((l) => l.startsWith("**Confidence that the problem is real:**")) ?? "";
    if (sources.length === 0 && !/☑ Low/.test(conf))
      errors.push("Evidence has no real source: mark confidence ☑ Low");
  }

  const hyp = text("Validation hypothesis");
  if (get("Validation hypothesis") && (hyp.match(/\*\*[^*\s][^*]*\*\*/g) ?? []).length < 4)
    errors.push('"Validation hypothesis" needs its four bold parts (change, outcome, role, signal)');

  for (const g of ["For the client", "For the team"])
    if (get(g) && !/^\d+\. \S/m.test(text(g))) errors.push(`"${g}" needs at least one numbered question`);

  for (const [n, re] of [["Included", /^- \S/m], ["Out of scope (for now)", /^- \S/m], ["User flow (step by step)", /^1\. \S/m]])
    if (get(n) && !re.test(text(n))) errors.push(`"${n}" needs at least one list item`);
  return errors;
}

/**
 * @param {string[]} argv
 * @returns {number} 0 pass, `EXIT_FAIL` differences found, `EXIT_USAGE` bad arguments or unreadable file.
 */
export function main(argv) {
  if (argv.length !== 3 || argv[0] !== "--template") {
    process.stderr.write("Usage: node check-proposal.mjs --template <path> <proposal.md|->\n");
    return EXIT_USAGE;
  }
  let text, templateText;
  try {
    templateText = readFileSync(argv[1], "utf8");
    // File descriptor 0 is stdin.
    text = readFileSync(argv[2] === "-" ? 0 : argv[2], "utf8");
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    return EXIT_USAGE;
  }
  const errors = checkProposal(text, templateText);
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
