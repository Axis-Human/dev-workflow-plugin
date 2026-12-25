#!/usr/bin/env node
/**
 * Format check for a plan rendered by plan-expert.
 *
 * Makes every plan look the same to implementers and reviewers. The format is
 * read at runtime from references/subtask-template.md (`--template` to override),
 * so editing the template changes the check. Checked:
 *   - the `## Plan:` header with Goal, Scope and a Subtasks count equal to the real count
 *   - 4 to 10 subtasks, `### Subtask N — title`, numbered 1..N without gaps
 *   - every subtask has the template's `####` sections, in order, each non-empty
 *   - "Where" lists a file path or module (or N/A), when the template asks for file paths
 *   - "Acceptance criteria" is a checkbox list, when the template asks for one
 *   - "Depends on" is None or points at an earlier subtask
 *   - "Definition of done" has every checkbox line the template lists
 *   - no placeholders (`<like this>`, TODO, TBD) outside code
 *
 * Writes nothing. Prints "PASS" or "FAIL (n)" plus one "- difference" per line.
 * Uses Node built-ins only.
 *
 * Usage: node check-plan.mjs [--template <template.md>] <plan.md|->
 * Exit codes: 0 pass · 1 differences found · 2 usage.
 */

import { readFileSync, realpathSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;
export const DEFAULT_TEMPLATE = fileURLToPath(
  new URL("../references/subtask-template.md", import.meta.url),
);
export const MIN_SUBTASKS = 4;
export const MAX_SUBTASKS = 10;

const lines = (text) => text.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd());

/**
 * Reads the sections the template defines inside its first fenced block.
 * A heading's annotation is the text after two spaces or an opening parenthesis.
 * @param {string} templateText
 * @returns {{sections: {name: string, note: string}[], done: string[]}}
 */
export function parseTemplate(templateText) {
  const block = /```[^\n]*\n([\s\S]*?)\n```/.exec(templateText);
  if (!block) throw new Error("template has no fenced block");
  const sections = [];
  const done = [];
  for (const line of lines(block[1])) {
    const h = /^#### (.+?)(?:\s{2,}|\s(?=\())(.*)$|^#### (.+)$/.exec(line);
    if (h) sections.push({ name: h[3] ?? h[1], note: h[2] ?? "" });
    else if (/^- \[ \] /.test(line)) done.push(line);
  }
  if (sections.length === 0) throw new Error("template defines no #### sections");
  return { sections, done };
}

/** Text with fenced blocks and inline code removed, so `<T>` in code is not a placeholder. */
const withoutCode = (s) => s.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
const PLACEHOLDER = /<[A-Za-z][^>\n]*>|\b(?:TODO|TBD|FIXME|lorem ipsum)\b/;
/** A path or module: has a slash, or a dotted file name like `app.ts`. */
const HAS_PATH = /[\w.-]+\/[\w./-]+|`[^`\s]+\.\w+`|\b[\w-]+\.\w{1,5}\b/;

/**
 * @param {string} text the rendered plan
 * @param {{sections: {name: string, note: string}[], done: string[]}} template from parseTemplate
 * @returns {string[]} differences; empty when the plan is well formed
 */
export function checkPlan(text, template) {
  const errors = [];
  const all = lines(text);
  const nonEmpty = all.filter((l) => l !== "");
  if (nonEmpty.length === 0) return ["plan is empty"];

  // Header: `## Plan:` then the Goal / Scope / Subtasks line.
  const first = nonEmpty[0];
  if (!/^## Plan: \S/.test(first)) errors.push(`line 1: expected "## Plan: <title>", got "${first.slice(0, 60)}"`);
  const meta = nonEmpty[1] ?? "";
  const goal = /\*\*Goal:\*\*\s*(\S.*?)(?=\s+\*\*Scope:\*\*)/.exec(meta);
  const scope = /\*\*Scope:\*\*\s*(\S.*?)(?=\s+\*\*Subtasks:\*\*)/.exec(meta);
  const count = /\*\*Subtasks:\*\*\s*(\d+)\s*$/.exec(meta);
  if (!goal || !scope || !count)
    errors.push('line 2: expected "**Goal:** … **Scope:** … **Subtasks:** <number>"');

  // Split into subtasks at their `### ` headings, ignoring fenced code.
  const subtasks = [];
  let inFence = false;
  for (const line of all) {
    if (line.startsWith("```")) inFence = !inFence;
    if (!inFence && /^### /.test(line)) subtasks.push({ heading: line, body: [] });
    else if (subtasks.length) subtasks.at(-1).body.push(line);
  }

  if (subtasks.length < MIN_SUBTASKS || subtasks.length > MAX_SUBTASKS)
    errors.push(`expected ${MIN_SUBTASKS}-${MAX_SUBTASKS} subtasks, got ${subtasks.length}`);
  if (count && Number(count[1]) !== subtasks.length)
    errors.push(`header says ${count[1]} subtasks, plan has ${subtasks.length}`);

  subtasks.forEach((st, i) => {
    const n = i + 1;
    const m = /^### Subtask (\d+) — (\S.*)$/.exec(st.heading);
    const at = `Subtask ${n}`;
    if (!m) {
      errors.push(`${at}: heading must be "### Subtask ${n} — <title>", got "${st.heading.slice(0, 60)}"`);
    } else if (Number(m[1]) !== n) {
      errors.push(`${at}: numbered ${m[1]}, expected ${n} (no gaps, no repeats)`);
    }

    // Collect `#### ` sections in order.
    const found = [];
    let fence = false;
    for (const line of st.body) {
      if (line.startsWith("```")) fence = !fence;
      const h = !fence && /^#### (.+)$/.exec(line);
      if (h) found.push({ name: h[1].trim(), body: [] });
      else if (found.length) found.at(-1).body.push(line);
      else if (line !== "") errors.push(`${at}: text before the first section: "${line.slice(0, 60)}"`);
    }
    const wanted = template.sections.map((s) => s.name);
    const got = found.map((s) => s.name);
    if (got.join("|") !== wanted.join("|")) {
      const missing = wanted.filter((w) => !got.includes(w));
      if (missing.length) errors.push(`${at}: missing section(s) "${missing.join('", "')}"`);
      const extra = got.filter((g) => !wanted.includes(g));
      if (extra.length) errors.push(`${at}: unknown section(s) "${extra.join('", "')}"`);
      if (!missing.length && !extra.length) errors.push(`${at}: sections out of order (expected ${wanted.join(" → ")})`);
    }

    for (const sec of found) {
      const tpl = template.sections.find((s) => s.name === sec.name);
      if (!tpl) continue;
      const body = sec.body.filter((l) => l !== "");
      const where = `${at} "${sec.name}"`;
      if (body.length === 0) {
        errors.push(`${where} is empty (write N/A when nothing applies)`);
        continue;
      }
      const joined = body.join("\n");
      if (/file paths/i.test(tpl.note) && joined.trim() !== "N/A" && !HAS_PATH.test(joined))
        errors.push(`${where} names no file path or module (or N/A)`);
      if (/checkbox/i.test(tpl.note) && !body.some((l) => /^- \[ \] \S/.test(l)))
        errors.push(`${where} needs a checkbox list ("- [ ] …")`);
      if (/None/.test(tpl.note)) {
        const dep = joined.trim();
        if (dep !== "None") {
          for (const d of body) {
            const dm = /^(?:- )?Subtask (\d+) — \S/.exec(d.trim());
            if (!dm) errors.push(`${where}: "${d.slice(0, 60)}" must be "Subtask N — title" or "None"`);
            else if (Number(dm[1]) >= n) errors.push(`${where}: Subtask ${dm[1]} is not an earlier subtask`);
          }
        }
      }
      if (sec.name === template.sections.at(-1).name) {
        for (const item of template.done)
          if (!body.includes(item)) errors.push(`${where} is missing "${item}"`);
      }
    }
  });

  const stray = PLACEHOLDER.exec(withoutCode(all.join("\n")));
  if (stray) errors.push(`placeholder left in the plan: "${stray[0]}"`);
  return errors;
}

/**
 * @param {string[]} argv
 * @returns {number} 0 pass, `EXIT_FAIL` differences found, `EXIT_USAGE` bad arguments or unreadable file.
 */
export function main(argv) {
  let templatePath = DEFAULT_TEMPLATE;
  if (argv[0] === "--template") {
    templatePath = argv[1];
    argv = argv.slice(2);
  }
  if (argv.length !== 1 || !templatePath) {
    process.stderr.write("Usage: node check-plan.mjs [--template <template.md>] <plan.md|->\n");
    return EXIT_USAGE;
  }
  let text;
  let template;
  try {
    template = parseTemplate(readFileSync(templatePath, "utf8"));
    // File descriptor 0 is stdin: the skill pipes the plan in through a heredoc.
    text = readFileSync(argv[0] === "-" ? 0 : argv[0], "utf8");
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    return EXIT_USAGE;
  }
  const errors = checkPlan(text, template);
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
