import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const GUARD = path.join(import.meta.dirname, 'guard.js');
const run = (input, raw) => spawnSync('node', [GUARD], { input: raw ?? JSON.stringify(input), encoding: 'utf8' });
const bash = (command, cwd) => ({ tool_name: 'Bash', tool_input: { command }, cwd });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const mkRepo = (branch) => {
  const dir = fs.mkdtempSync(path.join(tmp, 'repo-'));
  const git = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'ignore' });
  git('init', '-b', 'main');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--allow-empty', '-m', 'init');
  if (branch !== 'main') git('checkout', '-b', branch);
  return dir;
};
const onMain = mkRepo('main');
const onFeature = mkRepo('feat/x');

const decides = (input, decision) => {
  const r = run(input);
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(out.hookEventName, 'PreToolUse');
  assert.equal(out.permissionDecision, decision);
  assert.ok(out.permissionDecisionReason.length > 0);
};
const blocks = (input) => decides(input, 'deny');
// Main and merges are not denied: they go to the user, who may approve them.
const asks = (input) => decides(input, 'ask');
const passes = (input) => {
  const r = run(input);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
};

test('guard 1: push/commit to main', () => {
  asks(bash('git push origin main', onFeature));
  asks(bash('git push origin HEAD:refs/heads/master', onFeature));
  asks(bash('git push', onMain));
  asks(bash('git commit -m x', onMain));
  asks(bash('npm test && git push origin main', onFeature));
  passes(bash('git push', onFeature));
  passes(bash('git push -u origin feat/x', onMain));
  passes(bash('git commit -m x', onFeature));
});

test('guard 1: git failure allows', () => {
  passes(bash('git commit -m x', tmp));
});

test('guard 2: secrets', () => {
  blocks({ tool_name: 'Write', tool_input: { file_path: '/p/.env' }, cwd: tmp });
  blocks({ tool_name: 'Edit', tool_input: { file_path: '/p/.env.local' }, cwd: tmp });
  blocks({ tool_name: 'Write', tool_input: { file_path: '/p/server.pem' }, cwd: tmp });
  blocks(bash('echo KEY=1 >> .env', tmp));
  blocks(bash('cat x | tee -a ~/.npmrc', tmp));
  passes({ tool_name: 'Write', tool_input: { file_path: '/p/.env.example' }, cwd: tmp });
  passes({ tool_name: 'Edit', tool_input: { file_path: '/p/src/environment.ts' }, cwd: tmp });
  passes(bash('echo hi > notes.txt', tmp));
  passes(bash('ls 2>&1', tmp));
});

test('guard 3: rm -rf outside the project', () => {
  blocks(bash('rm -rf /etc/foo', tmp));
  blocks(bash('rm -fr ~/work', tmp));
  blocks(bash('rm -r -f ../other', tmp));
  blocks(bash('rm --recursive --force $HOME/x', tmp));
  blocks(bash('rm -rf /', tmp));
  passes(bash('rm -rf node_modules', tmp));
  passes(bash(`rm -rf ${tmp}/build`, tmp));
  blocks(bash('rm -r ~/foo', tmp));
  blocks(bash('sudo rm -rf ~/foo', tmp));
  passes(bash('rm /etc/foo', tmp));
});

test('guard 4: PR merge asks the user', () => {
  asks(bash('gh pr merge 12 --squash', tmp));
  asks({ tool_name: 'mcp__github__merge_pull_request', tool_input: {}, cwd: tmp });
  asks(bash('gh api -X PUT repos/o/r/pulls/37/merge', tmp));
  asks(bash('gh api --method PUT /repos/o/r/pulls/37/merge -f merge_method=squash', tmp));
  asks(bash('gh api -X PUT repos/o/r/pulls/37/merge?merge_method=squash', tmp));
  asks(bash('gh api -X PUT repos/o/r/pulls/37/merge/', tmp));
  passes(bash('gh api -X PUT repos/o/r/pulls/37/mergeable', tmp));
  passes(bash('gh api repos/o/r/pulls/37', tmp));
  passes(bash('gh api repos/o/r/pulls/37/merge', tmp));
  passes(bash('gh pr view 12', tmp));
  passes({ tool_name: 'mcp__github__create_pull_request', tool_input: {}, cwd: tmp });
});

test('invalid JSON allows with a stderr line', () => {
  const r = run(null, 'not json');
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
  assert.ok(r.stderr.length > 0);
});

test('wrappers, copies and a switch earlier in the command do not slip through', () => {
  asks(bash('sudo git push origin main', onFeature));
  asks(bash('env FOO=1 git push origin main', onFeature));
  asks(bash('FOO=1 nohup git push origin main', onFeature));
  blocks(bash('cp /tmp/x .env', tmp));
  blocks(bash('mv -f secrets.txt ~/.npmrc', tmp));
  blocks(bash('install -m 600 key id_rsa', tmp));
  asks(bash('git switch main && git commit -m x', onFeature));
  asks(bash('git checkout master; git push', onFeature));
  passes(bash('cp .env.example .env.sample', tmp));
  passes(bash('git switch -c feat/y && git commit -m x', onFeature));
  passes(bash('git checkout main -- file.txt && git commit -m x', onFeature));
});

test('a denied action is not hidden behind an approvable one in the same command', () => {
  blocks(bash('git push origin main && rm -rf ~/foo', onFeature));
  blocks(bash('gh pr merge 12 && echo KEY=1 >> .env', tmp));
  blocks(bash('git push origin main > .env', onFeature));
});
