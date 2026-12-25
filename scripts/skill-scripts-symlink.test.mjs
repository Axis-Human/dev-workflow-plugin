// Every skill script must run when the plugin is reached through a symlink
// (a linked plugins folder, or the OpenCode install). A script that skips
// main() exits 0 with no output, which a skill reads as a passed check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scripts = fs.readdirSync(path.join(root, 'skills')).flatMap((skill) => {
  const dir = path.join(root, 'skills', skill, 'scripts');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.mjs') && !f.endsWith('.test.mjs'))
    .map((f) => path.join('skills', skill, 'scripts', f));
});

test('there are skill scripts to check', () => {
  assert.ok(scripts.length > 0);
});

for (const script of scripts) {
  test(`${script} runs through a symlink`, () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-symlink-'));
    try {
      const link = path.join(dir, 'plugin');
      fs.symlinkSync(root, link, 'dir');
      // An argument no script accepts: main() must complain and exit non-zero.
      const run = (base) => {
        const r = spawnSync(process.execPath, [path.join(base, script), '--no-such-flag'], { cwd: dir, encoding: 'utf8', input: '' });
        return { code: r.status, out: r.stdout + r.stderr };
      };
      const direct = run(root);
      assert.notEqual(direct.code, 0);
      assert.notEqual(direct.out, '');
      assert.deepEqual(run(link), direct);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}
