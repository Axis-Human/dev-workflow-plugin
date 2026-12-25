#!/usr/bin/env node
/**
 * Format check for a rendered ClickUp task, before it is shown or created.
 *
 * Compares the task with the template of its type (read at runtime, so a
 * template edit needs no code edit) and checks:
 *   - the title is `# [TYPE] text`, TYPE matching the template ([US] [BUG] [IMP] [SPIKE]; a [TASK] uses its area: [FE] [BE] [DevOps])
 *   - every `##` / `###` heading of the template, in the template's order; a
 *     heading the template marks with `*(…)*` (optional, conditional) may be left out
 *   - no heading the template does not have (except a closing "Open Questions")
 *   - no placeholder left: `{…}`, `{{…}}`, `<…>`, `[...]`, `[what's missing]` (code spans are ignored)
 *   - sections whose template has checkboxes keep at least one `- [ ]`, and fixed
 *     checklist lines (the "General" definition of done) are kept verbatim
 *   - a Summary of 1 to 3 lines, as the last section
 *   - rules a template cannot express: US story sentence, BUG severity / frequency,
 *     IMP date, SPIKE single question and timebox
 *
 * Writes nothing. Prints "PASS" or the list of differences. Node built-ins only.
 *
 * Usage:
 *   node check-task.mjs --template <path> <task.md|->
 * The template file name (`us_task_template.md`, …) says which type to expect.
 *
 * Exit codes: 0 pass · 1 differences found · 2 usage.
 */

import { readFileSync, realpathSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";

export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;

const TYPES = { us: "US", bug: "BUG", imp: "IMP", task: "TASK", spike: "SPIKE" };
// [TASK] tickets are titled by area, as task_task_template.md asks.
const AREAS = ["FE", "BE", "DevOps"];
const EXTRA_HEADINGS = ["Open Questions"];

/** Type of a template from its file name, or null. */
export function typeOfTemplate(path) {
  const m = /^([a-z]+)_task_template\.md$/.exec(basename(path));
  return m ? (TYPES[m[1]] ?? null) : null;
}

/** Splits markdown into its title and its `##` / `###` sections. */
export function parse(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  let title = null;
  const sections = [];
  let inFence = false;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^```/.test(line)) inFence = !inFence;
    const h = !inFence && /^(#{1,3}) (.+)$/.exec(line);
    if (h && h[1] === "#" && title === null) {
      title = h[2];
    } else if (h && h[1] !== "#") {
      const annotated = /\s*\*\(.*\)\*\s*$/.test(h[2]);
      sections.push({
        level: h[1].length,
        name: h[2].replace(/\s*\*\(.*\)\*\s*$/, "").trim(),
        omittable: annotated,
        lines: [],
      });
    } else if (sections.length) {
      sections[sections.length - 1].lines.push(line);
    }
  }
  return { title, sections };
}

const body = (s) => s.lines.filter((l) => l.trim() !== "" && l.trim() !== "---");

/** Placeholders outside code; the ones a template uses to mark slots. */
export function findPlaceholders(text) {
  const noCode = text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  return (
    noCode.match(/\{\{[^}\n]*\}\}|\{[^}\n]*\}|<[^>\n]+>|\[\s*(?:\.\.\.|…)\s*\]|\[what's missing\]/g) ?? []
  );
}

/**
 * @param {string} text the rendered task
 * @param {string} templateText the template of its type
 * @param {string} type expected type, e.g. "US"
 * @returns {string[]} differences; empty when the task follows the template
 */
export function checkTask(text, templateText, type) {
  const errors = [];
  const task = parse(text);
  const tpl = parse(templateText);

  const t = task.title && /^\[([A-Za-z/]+)\] (\S.*)$/.exec(task.title);
  if (!task.title) errors.push('missing title line "# [TYPE] text"');
  else if (!t) errors.push(`title must look like "# [${type}] text", got "${task.title}"`);
  else if (type === "TASK" ? !AREAS.includes(t[1]) : t[1] !== type)
    errors.push(`title prefix is [${t[1]}], expected ${type === "TASK" ? "[FE], [BE] or [DevOps]" : `[${type}]`}`);

  // Headings: the task's must be the template's, in order; annotated ones may be missing.
  const names = task.sections.map((s) => s.name);
  let pos = 0;
  for (const s of tpl.sections) {
    const at = names.indexOf(s.name, pos);
    if (at === -1) {
      if (!s.omittable) {
        const elsewhere = names.includes(s.name);
        errors.push(
          elsewhere
            ? `heading "${s.name}" is out of order`
            : `missing heading "${"#".repeat(s.level)} ${s.name}"`,
        );
      }
    } else pos = at + 1;
  }
  const known = new Set([...tpl.sections.map((s) => s.name), ...EXTRA_HEADINGS]);
  for (const n of names) if (!known.has(n)) errors.push(`heading "${n}" is not in the template`);
  const dupes = names.filter((n, i) => names.indexOf(n) !== i);
  for (const n of new Set(dupes)) errors.push(`heading "${n}" appears twice`);

  for (const p of new Set(findPlaceholders(text))) errors.push(`placeholder left: ${p}`);

  const get = (name) => task.sections.find((s) => s.name === name);
  for (const ts of tpl.sections) {
    const s = get(ts.name);
    if (!s) continue;
    const lines = body(s);
    if (lines.length === 0 && body(ts).length) errors.push(`"${ts.name}" is empty`);
    const tplBoxes = ts.lines.filter((l) => /^- \[ \]/.test(l));
    if (tplBoxes.length && !lines.some((l) => /^- \[[ xX]\] \S/.test(l)))
      errors.push(`"${ts.name}" needs at least one "- [ ]" item`);
    // Checklist lines with no slot are fixed text (e.g. the general definition of done).
    if (ts.name === "General")
      for (const l of tplBoxes)
        if (!s.lines.some((x) => x.trim() === l.trim())) errors.push(`"General" is missing "${l}"`);
  }

  // Summary: 1-3 lines, and the last section (Open Questions may follow it).
  const summary = get("Summary");
  if (summary) {
    const n = body(summary).length;
    if (n < 1 || n > 3) errors.push(`Summary must have 1 to 3 lines, has ${n}`);
    const last = names.filter((x) => !EXTRA_HEADINGS.includes(x)).at(-1);
    if (last !== "Summary") errors.push('"Summary" must be the last section');
  }

  errors.push(...checkType(type, text, get));
  return errors;
}

/** Rules the template cannot express. */
function checkType(type, text, get) {
  const errors = [];
  const sectionText = (name) => (get(name) ? body(get(name)).join("\n") : "");
  if (type === "US") {
    const s = sectionText("User Story");
    if (s && !/As an? \*\*[^*]+\*\*/.test(s) || s && !/I want to \*\*[^*]+\*\*/.test(s) || s && !/so that \*\*[^*]+\*\*/.test(s))
      errors.push('"User Story" must read: As a **role**, I want to **action** so that **goal**');
  }
  if (type === "BUG") {
    const sev = sectionText("Severity");
    if (sev && !/^\*\*(Critical|High|Medium|Low)\*\* — \S/.test(sev))
      errors.push('"Severity" must start "**Critical|High|Medium|Low** — justification"');
    const steps = sectionText("Steps to Reproduce");
    if (steps && !/^1\. \S/m.test(steps)) errors.push('"Steps to Reproduce" must be a numbered list');
    if (steps && !/\*\*Frequency:\*\* (Always|Sometimes|Rarely|Could not reproduce locally)\s*$/m.test(steps))
      errors.push('"Frequency" must be Always, Sometimes, Rarely or Could not reproduce locally');
  }
  if (type === "IMP") {
    const date = /\*\*Date:\*\* (\S+)/.exec(sectionText("Origin"));
    if (get("Origin") && !(date && /^\d{4}-\d{2}-\d{2}$/.test(date[1]) && !Number.isNaN(Date.parse(date[1]))))
      errors.push('"Origin" Date must be a real YYYY-MM-DD date');
  }
  if (type === "SPIKE") {
    const q = sectionText("Central Question");
    if (q && (q.match(/\?/g) ?? []).length !== 1) errors.push('"Central Question" must hold exactly one question');
    if (get("Timebox") && !/^\*\*[^*]+\*\*/.test(sectionText("Timebox")))
      errors.push('"Timebox" must start with the bold duration');
  }
  return errors;
}

/**
 * @param {string[]} argv
 * @returns {number} 0 pass, `EXIT_FAIL` differences found, `EXIT_USAGE` bad arguments or unreadable file.
 */
export function main(argv) {
  const usage = () => {
    process.stderr.write("Usage: node check-task.mjs --template <path> <task.md|->\n");
    return EXIT_USAGE;
  };
  if (argv.length !== 3 || argv[0] !== "--template") return usage();
  const type = typeOfTemplate(argv[1]);
  if (!type) {
    process.stderr.write(`Unknown template "${argv[1]}": expected <type>_task_template.md\n`);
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
  const errors = checkTask(text, templateText, type);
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
