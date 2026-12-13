// Run: node --test skills/wiki-forge/scripts/check-wiki.test.mjs
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { checkWiki, main } from "./check-wiki.mjs";

const dirs = [];
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Builds a valid vault, then applies `over` ({ path: content | null }) to break it. */
function vault(over = {}) {
  const root = mkdtempSync(join(tmpdir(), "check-wiki-"));
  dirs.push(root);
  const files = {
    "raw/notes.md": "original",
    "wiki/index.md": "# Index\n\n| Page | Summary |\n|---|---|\n| [[alpha]] | a |\n| [[call-1]] | s |\n",
    "wiki/log.md": "# Log\n\n## [2026-01-31] ingest | Call 1\n- pages\n",
    "wiki/sync.md": "| Repo | Last synced hash | Date |\n|---|---|---|\n| api | a1b2c3d | 2026-02-01 |\n",
    "wiki/logs/2026-02-01.md": "# Sync\n[[not-a-page-but-skipped-nowhere]]\n",
    "wiki/sources/call-1.md": "# Call 1\n\nFrom [[raw/notes.md]] and [[alpha|Alpha]].\n",
    "wiki/concepts/alpha.md": "# Alpha\n\nSee [[call-1#Top]].\n",
  };
  delete files["wiki/logs/2026-02-01.md"];
  for (const [p, c] of Object.entries({ ...files, ...over })) {
    if (c === null) continue;
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), c);
  }
  return root;
}

const has = (errs, s) => errs.some((e) => e.includes(s));

test("valid vault passes", () => assert.deepEqual(checkWiki(vault()), []));

test("broken wikilink is reported, code spans are ignored", () => {
  const v = vault({ "wiki/concepts/alpha.md": "# A\n[[ghost]] and `[[ignored]]`\n" });
  const errs = checkWiki(v);
  assert.ok(has(errs, "[[ghost]]"));
  assert.ok(!has(errs, "ignored"));
});

test("index must list every page and no missing page", () => {
  assert.ok(has(checkWiki(vault({ "wiki/concepts/beta.md": "# B\n" })), "does not list wiki/concepts/beta.md"));
  assert.ok(has(checkWiki(vault({ "wiki/index.md": "[[alpha]] [[call-1]] [[nope]]" })), "lists missing page [[nope]]"));
  assert.ok(has(checkWiki(vault({ "wiki/index.md": null })), "wiki/index.md is missing"));
});

test("log entries need the format and a real date", () => {
  assert.ok(has(checkWiki(vault({ "wiki/log.md": "## 2026-01-31 ingest | x\n" })), "entry not"));
  assert.ok(has(checkWiki(vault({ "wiki/log.md": "## [2026-13-40] ingest | x\n" })), "invalid date"));
  assert.ok(has(checkWiki(vault({ "wiki/log.md": "## [2026-01-31] ingest\n" })), "entry not"));
});

test("sync.md needs the table, hex hashes and valid dates", () => {
  const t = (row) => `| Repo | Last synced hash | Date |\n|---|---|---|\n${row}\n`;
  assert.ok(has(checkWiki(vault({ "wiki/sync.md": t("| api | xyz123 | 2026-02-01 |") })), "not a hex hash"));
  assert.ok(has(checkWiki(vault({ "wiki/sync.md": t("| api | a1b2c3d | 2026-02-30 |") })), "valid YYYY-MM-DD"));
  assert.ok(has(checkWiki(vault({ "wiki/sync.md": "| Name | Hash |\n|---|---|\n" })), "header"));
  assert.deepEqual(checkWiki(vault({ "wiki/sync.md": null })), []); // optional
});

test("source pages must link an existing raw file", () => {
  assert.ok(has(checkWiki(vault({ "wiki/sources/call-1.md": "# C\n[[alpha]]\n" })), "links no existing file under raw/"));
  assert.ok(has(checkWiki(vault({ "wiki/sources/call-1.md": "# C\n[[raw/missing.md]]\n" })), "missing.md"));
  assert.deepEqual(checkWiki(vault({ "wiki/sources/call-1.md": "# C\n[n](../../raw/notes.md)\n" })), []);
});

test("CLI: PASS, FAIL and usage exit codes", () => {
  const out = [];
  const write = process.stdout.write;
  process.stdout.write = (s) => (out.push(s), true);
  const err = process.stderr.write;
  process.stderr.write = () => true;
  try {
    assert.equal(main([vault()]), 0);
    assert.equal(out.join(""), "PASS\n");
    out.length = 0;
    assert.equal(main([vault({ "wiki/log.md": "## bad\n" })]), 1);
    assert.match(out.join(""), /^FAIL \(1\)\n- /);
    assert.equal(main([]), 2);
    assert.equal(main(["/no/such/dir"]), 2);
  } finally {
    process.stdout.write = write;
    process.stderr.write = err;
  }
});
