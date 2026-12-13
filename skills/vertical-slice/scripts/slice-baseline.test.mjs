// Run: node --test skills/vertical-slice/scripts/slice-baseline.test.mjs
// Pure functions only, with inline data: no gh, git or network.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildDeliveryReport,
  buildFlowReport,
  isExcludedFile,
  isRelease,
  isShallow,
  mergeHead,
  openAtOnce,
  parseArgs,
  parseGitHubPrs,
  parseGitMerges,
  parseNumstat,
  parseTimeInStatus,
  percentile,
  renderDelivery,
  renderFlow,
  typeOf,
  workingDays,
} from "./slice-baseline.mjs";

const DAY = 86400000;
// Monday 2026-01-05 00:00 UTC.
const MON = Date.UTC(2026, 0, 5);

test("typeOf reads the change type, hotfix wins, ticket prefixes are skipped", () => {
  assert.equal(typeOf("feat: add x"), "feat");
  assert.equal(typeOf("[Feature] add x"), "feat");
  assert.equal(typeOf("[CU-86c0abc] fix: crash"), "fix");
  assert.equal(typeOf("ABC-123: refactor module"), "refactor");
  assert.equal(typeOf("feat: add hotfix flow"), "hotfix");
  assert.equal(typeOf("Update things"), "other");
  assert.equal(typeOf(undefined), "other");
});

test("workingDays skips weekends and handles partial days", () => {
  assert.equal(workingDays(MON, MON + DAY), 1);
  assert.equal(workingDays(MON + 4 * DAY, MON + 7 * DAY), 1); // Fri -> Mon: only Friday
  assert.equal(workingDays(MON + 5 * DAY, MON + 6 * DAY), 0); // Saturday
  assert.equal(workingDays(MON, MON + DAY / 2), 0.5);
  assert.equal(workingDays(MON + DAY, MON), 0);
});

test("isRelease, isExcludedFile and isShallow", () => {
  assert.ok(isRelease("v23.0.0"));
  assert.ok(isRelease("release/x"));
  assert.ok(!isRelease("feat/release-notes"));
  assert.ok(isExcludedFile("package-lock.json"));
  assert.ok(isExcludedFile("web/dist/app.js"));
  assert.ok(isExcludedFile("a/b.min.js"));
  assert.ok(!isExcludedFile("src/app.ts"));
  assert.ok(isShallow({ files: 10, lines: 100 })); // 10 per file
  assert.ok(!isShallow({ files: 10, lines: 200 })); // 20 per file
  assert.ok(!isShallow({ files: 0, lines: 0 }));
});

test("percentile interpolates and handles empty input", () => {
  assert.equal(percentile([], 0.5), null);
  assert.equal(percentile([3, 1, 2], 0.5), 2);
  assert.equal(percentile([1, 2, 3, 4], 0.5), 2.5);
  assert.equal(percentile([1, 2, 3, 4], 0.85), 3.55);
});

test("parseNumstat counts files and lines, skips excluded files, tolerates binaries", () => {
  const raw = "10\t2\tsrc/a.ts\n-\t-\tlogo.png\n500\t400\tpackage-lock.json\n";
  assert.deepEqual(parseNumstat(raw), { files: 2, lines: 12 });
  assert.deepEqual(parseNumstat(""), { files: 0, lines: 0 });
});

test("mergeHead and parseGitMerges read merge commit records", () => {
  assert.equal(mergeHead("Merge pull request #12 from org/feat/x"), "feat/x");
  assert.equal(mergeHead("Merge branch 'feat/y'"), "feat/y");
  assert.equal(mergeHead("Update readme"), null);
  const raw =
    "abc\x1f2026-01-07T10:00:00Z\x1fMerge pull request #1 from o/feat/x\x1fAdd the thing\nmore\x1e" +
    "def\x1f2026-01-08T10:00:00Z\x1fMerge branch 'fix/z'\x1f\x1e";
  const merges = parseGitMerges(raw);
  assert.equal(merges.length, 2);
  assert.deepEqual(merges[0], { sha: "abc", end: Date.parse("2026-01-07T10:00:00Z"), title: "Add the thing", head: "feat/x" });
  assert.equal(merges[1].title, "Merge branch 'fix/z'"); // empty body falls back to the subject
});

test("parseGitHubPrs drops bots and release PRs, subtracts excluded files", () => {
  const pr = (over) => ({
    number: 1,
    title: "feat: a",
    headRefName: "feat/a",
    createdAt: "2026-01-06T09:00:00Z",
    mergedAt: "2026-01-08T09:00:00Z",
    changedFiles: 3,
    author: { __typename: "User", login: "ana" },
    commits: { nodes: [{ commit: { authoredDate: "2026-01-05T09:00:00Z" } }] },
    files: {
      nodes: [
        { path: "a.ts", additions: 5, deletions: 1 },
        { path: "yarn.lock", additions: 90, deletions: 90 },
        { path: "b.ts", additions: 2, deletions: 0 },
      ],
    },
    ...over,
  });
  const items = parseGitHubPrs([
    pr({}),
    pr({ author: { __typename: "Bot", login: "dependabot" } }),
    pr({ headRefName: "release/1.0" }),
    pr({ title: "v2.0.0 -> Main" }),
  ]);
  assert.equal(items.length, 1);
  assert.deepEqual(items[0], {
    dev: "ana",
    type: "feat",
    files: 2, // 3 changed minus the lock file
    lines: 8,
    start: Date.parse("2026-01-05T09:00:00Z"), // earlier first commit wins over PR creation
    end: Date.parse("2026-01-08T09:00:00Z"),
  });
});

test("openAtOnce counts changes open at 14:00 UTC on weekdays with something open", () => {
  const rows = [
    { start: MON, end: MON + 2 * DAY }, // open Mon and Tue 14:00
    { start: MON + 1 * DAY, end: MON + 3 * DAY }, // open Tue and Wed
  ];
  assert.deepEqual(openAtOnce(rows, { since: MON, now: MON + 7 * DAY }), [1, 2, 1]);
});

const item = (i, over = {}) => ({
  dev: "ana",
  type: "feat",
  files: 10,
  lines: 100,
  start: MON + i * DAY,
  end: MON + i * DAY + DAY,
  ...over,
});

test("buildDeliveryReport needs MIN_SAMPLE changes and ignores ones outside the window", () => {
  const now = MON + 30 * DAY;
  const base = { since: MON, now, source: "test", windowDays: 30 };
  assert.equal(buildDeliveryReport({ ...base, items: [item(0), item(1)] }), null);
  const outside = [item(0), item(1), item(2), item(3), item(4, { end: now + DAY })];
  assert.equal(buildDeliveryReport({ ...base, items: outside }), null);
});

test("buildDeliveryReport computes the all row and renders it", () => {
  const now = MON + 30 * DAY;
  const items = [
    item(0, { files: 5 }),
    item(1, { files: 10 }),
    item(2, { files: 30, lines: 300 }), // wide, shallow: 10 lines per file
    item(3, { files: 50 }),
    item(4, { files: 10, end: MON + 4 * DAY + 4 * DAY }), // Friday to Tuesday: spans a weekend
  ];
  const report = buildDeliveryReport({ items, since: MON, now, source: "GitHub", windowDays: 30 });
  assert.equal(report.count, 5);
  const all = report.types[0];
  assert.equal(all.type, "all");
  assert.equal(all.count, 5);
  assert.equal(all.filesTypical, 10);
  assert.equal(all.overTargetPct, 40); // 30 and 50 files
  assert.equal(all.overCeilingPct, 20); // 50 files
  assert.equal(all.wideShallowPct, 100); // only the 30-file change sits between 24 and 45
  const md = renderDelivery(report);
  assert.match(md, /^## Delivery baseline\nSource: GitHub · last 30 days · 5 changes/);
  assert.match(md, /\| all \| 5 \|/);
});

test("parseTimeInStatus maps statuses to categories and reports unmapped ones", () => {
  const json = {
    tasks: {
      t1: { status_history: [{ status: "In Progress", total_time_minutes: 1440 * 7 }, { status: "Weird", total_time_minutes: 10 }] },
      t2: { status_history: [{ status: "in progress", total_time_minutes: 0 }] },
      t3: { nothing: true },
    },
  };
  const { rows, unmapped } = parseTimeInStatus(json, { "in progress": "Active" });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].Active, 5); // 7 calendar days x 5/7
  assert.equal(rows[0].Review, 0);
  assert.deepEqual(unmapped, ["weird"]);
  assert.throws(() => parseTimeInStatus(json, { x: "Nope" }), /unknown category/);
});

test("buildFlowReport needs MIN_SAMPLE tasks, computes flow efficiency, renders it", () => {
  const row = (Active, Review, QA, Backlog = 0) => ({ Backlog, Active, Review, QA, Done: 0 });
  assert.equal(buildFlowReport({ rows: [row(1, 1, 1)], unmapped: [] }), null);
  const rows = Array.from({ length: 5 }, () => row(2, 1, 1)); // active is 2 of 4
  const report = buildFlowReport({ rows, unmapped: ["blocked"] });
  assert.equal(report.flowEfficiencyPct, 50);
  assert.equal(report.reviewQaWaitTypical, 2);
  const md = renderFlow(report);
  assert.match(md, /^## Time-in-status baseline/);
  assert.match(md, /Flow efficiency .*: 50%/);
  assert.match(md, /Statuses not in the map \(left out\): blocked/);
});

test("parseArgs validates flags", () => {
  assert.equal(parseArgs(["--window-days", "30", "--no-github", "--now", "2026-01-05"]).windowDays, 30);
  assert.equal(parseArgs(["--now", "2026-01-05"]).now, Date.parse("2026-01-05"));
  assert.throws(() => parseArgs(["--window-days", "0"]), /positive whole number/);
  assert.throws(() => parseArgs(["--bogus"]), /unknown argument/);
  assert.throws(() => parseArgs(["--time-in-status", "f.json"]), /--status-map/);
  assert.throws(() => parseArgs(["--now", "nope"]), /ISO date/);
});
