#!/usr/bin/env node
/**
 * Structural check of a wiki vault built by the wiki-* skills.
 *
 * Checks:
 *   - every [[wikilink]] (optional |alias or #heading) resolves to a page under wiki/
 *     or, when it points into raw/, to an existing raw file
 *   - wiki/index.md links every page under wiki/ and links no page that is missing
 *     (index, log, sync, sync-config, wiki/logs/ and dot-folders are meta, not pages)
 *   - wiki/log.md entries use `## [YYYY-MM-DD] <op> | <title>` with a real date
 *   - wiki/sync.md, when present, is the `Repo | Last synced hash | Date` table
 *     with hex hashes and real dates
 *   - each page in wiki/sources/ links at least one existing file under raw/
 *     (wikilink or markdown link)
 *
 * Not checked (judgment, not structure): frontmatter, language, link density,
 * incoming links, orphans, gaps. Links inside code fences and inline code are ignored.
 *
 * Writes nothing. Prints "PASS" or "FAIL (n)" and one "- <difference>" per line.
 * Uses Node built-ins only.
 *
 * Usage: node check-wiki.mjs <vault-dir>
 *
 * Exit codes: 0 pass · 1 differences found · 2 usage.
 */

import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";

export const EXIT_FAIL = 1;
export const EXIT_USAGE = 2;

const META = new Set(["index", "log", "sync", "sync-config"]);

/** All files under `dir` as vault-relative POSIX paths; dot-folders are skipped. */
function walk(root, dir = root) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".")) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(root, full));
    else out.push(relative(root, full).split(sep).join("/"));
  }
  return out;
}

const strip = (md) => md.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");

/** Targets of every [[wikilink]], without alias or heading. */
export function wikilinks(md) {
  return [...strip(md).matchAll(/\[\[([^\]\n]+?)\]\]/g)].map((m) =>
    m[1].split("|")[0].split("#")[0].trim(),
  );
}

/** Targets of every markdown link `[text](target)`, without heading or query. */
function mdLinks(md) {
  return [...strip(md).matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1].split(/[#?]/)[0]);
}

export function isRealDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/** @returns {string[]} differences; empty when the vault is well formed */
export function checkWiki(vault) {
  const errors = [];
  const files = walk(vault);
  const rawFiles = new Set(files.filter((f) => f.startsWith("raw/")));
  const pages = files.filter((f) => f.startsWith("wiki/") && f.endsWith(".md"));
  const pageKeys = pages.map((p) => p.slice("wiki/".length, -3));
  const isMeta = (p) => {
    const key = p.slice("wiki/".length, -3);
    return META.has(key) || key.startsWith("logs/");
  };

  /** Resolves a wikilink target to a page key, a raw file, or null. */
  const resolve = (t) => {
    const clean = t.replace(/^\.\//, "").replace(/\.md$/, "");
    if (!clean) return null;
    const asRaw = t.replace(/^(\.\.\/)+/, "");
    if (rawFiles.has(asRaw)) return asRaw;
    return pageKeys.find((k) => k === clean || k.endsWith("/" + clean) || posix.basename(k) === clean) ?? null;
  };

  const read = (p) => readFileSync(join(vault, p), "utf8").replace(/\r\n/g, "\n");

  for (const p of pages) {
    for (const t of wikilinks(read(p)))
      if (!resolve(t)) errors.push(`${p}: broken wikilink [[${t}]]`);
  }

  if (!pages.includes("wiki/index.md")) errors.push("wiki/index.md is missing");
  else {
    const listed = new Set();
    for (const t of wikilinks(read("wiki/index.md"))) {
      const hit = resolve(t);
      if (hit && !rawFiles.has(hit)) listed.add(hit);
      else if (!hit) errors.push(`wiki/index.md: lists missing page [[${t}]]`);
    }
    for (const p of pages)
      if (!isMeta(p) && !listed.has(p.slice("wiki/".length, -3)))
        errors.push(`wiki/index.md: does not list ${p}`);
  }

  if (!pages.includes("wiki/log.md")) errors.push("wiki/log.md is missing");
  else {
    for (const line of read("wiki/log.md").split("\n").filter((l) => l.startsWith("## "))) {
      const m = /^## \[(\d{4}-\d{2}-\d{2})\] (\S.*?) \| (\S.*)$/.exec(line);
      if (!m) errors.push(`wiki/log.md: entry not "## [YYYY-MM-DD] <op> | <title>": ${line}`);
      else if (!isRealDate(m[1])) errors.push(`wiki/log.md: invalid date ${m[1]}`);
    }
  }

  if (pages.includes("wiki/sync.md")) {
    const rows = read("wiki/sync.md").split("\n").filter((l) => l.trim().startsWith("|"));
    const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    const header = rows[0] ? cells(rows[0]).map((c) => c.toLowerCase()) : [];
    if (header.join("|") !== "repo|last synced hash|date")
      errors.push("wiki/sync.md: header must be `Repo | Last synced hash | Date`");
    for (const row of rows.slice(1).filter((r) => !/^[\s|:-]+$/.test(r))) {
      const [repo, hash, date] = cells(row);
      if (!repo) errors.push(`wiki/sync.md: row without a repo: ${row}`);
      if (!/^[0-9a-f]{7,40}$/i.test(hash ?? "")) errors.push(`wiki/sync.md: ${repo}: "${hash}" is not a hex hash`);
      if (!isRealDate(date ?? "")) errors.push(`wiki/sync.md: ${repo}: "${date}" is not a valid YYYY-MM-DD date`);
    }
  }

  for (const p of pages.filter((f) => f.startsWith("wiki/sources/"))) {
    const text = read(p);
    const rawLinks = [
      ...wikilinks(text).map(resolve),
      ...mdLinks(text).map((l) => l.replace(/^(\.\.\/)+/, "")),
    ].filter((r) => r && rawFiles.has(r));
    if (rawLinks.length === 0) errors.push(`${p}: links no existing file under raw/`);
  }
  return errors;
}

export function main(argv) {
  if (argv.length !== 1 || !existsSync(argv[0]) || !statSync(argv[0]).isDirectory()) {
    process.stderr.write("Usage: node check-wiki.mjs <vault-dir>\n");
    return EXIT_USAGE;
  }
  const errors = checkWiki(argv[0]);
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
