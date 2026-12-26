import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const script = path.join(path.dirname(new URL(import.meta.url).pathname), 'lint-plugin.mjs');
const GOOD_SKILL = '---\nname: demo\ndescription: Does things. Use when the user asks for a demo.\neffort: low\nallowed-tools: Read mcp__plugin_demo-plugin_srv__tool mcp__github__create_pull_request\n---\n\n## Objetivo\nDo it.\n';

function tree(overrides = {}) {
  const files = {
    '.claude-plugin/plugin.json': JSON.stringify({ name: 'demo-plugin', version: '1.0.0' }),
    '.claude-plugin/marketplace.json': JSON.stringify({ plugins: [{ name: 'demo-plugin', version: '1.0.0' }] }),
    '.mcp.json': JSON.stringify({ mcpServers: { srv: {} } }),
    'scripts/mcp-tools.json': JSON.stringify({ srv: ['tool'] }),
    'skills/demo/SKILL.md': GOOD_SKILL,
    'hooks/hooks.json': JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/h.js"' }] }] } }),
    'hooks/h.js': '',
    ...overrides,
  };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-plugin-'));
  for (const [rel, content] of Object.entries(files)) {
    if (content === null) continue;
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), content);
  }
  return dir;
}

function lint(overrides) {
  const dir = tree(overrides);
  try {
    const r = spawnSync('node', [script, dir], { encoding: 'utf8' });
    return { code: r.status, out: r.stdout };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const fails = (overrides, pattern) => {
  const r = lint(overrides);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, pattern);
};
const warns = (overrides, pattern) => {
  const r = lint(overrides);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, pattern);
};

test('clean tree passes with no problems', () => {
  const r = lint();
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^0 error\(s\), 0 warning\(s\)$/m);
});

test('error: skill name differs from folder', () =>
  fails({ 'skills/demo/SKILL.md': GOOD_SKILL.replace('name: demo', 'name: other') }, /error skills\/demo\/SKILL.md .*name/));
test('error: empty description', () =>
  fails({ 'skills/demo/SKILL.md': GOOD_SKILL.replace(/description: .*/, 'description:') }, /description is empty/));
test('error: invalid effort', () =>
  fails({ 'skills/demo/SKILL.md': GOOD_SKILL.replace('effort: low', 'effort: huge') }, /effort must be/));
test('error: wrong MCP prefix in skill', () =>
  fails({ 'skills/demo/SKILL.md': GOOD_SKILL.replace('mcp__plugin_demo-plugin_srv__tool', 'mcp__srv__tool') }, /MCP tool "mcp__srv__tool"/));
test('error: unknown server in agent tools list', () =>
  fails({ 'agents/a.md': '---\nname: a\ntools:\n  - Read\n  - mcp__plugin_demo-plugin_nope__x\n---\nbody\n' }, /agents\/a.md .*nope/));
test('error: missing CLAUDE_PLUGIN_ROOT path in skill', () =>
  fails({ 'skills/demo/SKILL.md': GOOD_SKILL + '\nRun ${CLAUDE_PLUGIN_ROOT}/scripts/missing.mjs\n' }, /scripts\/missing.mjs does not exist/));
test('placeholder paths are ignored', () => {
  const r = lint({ 'skills/demo/SKILL.md': GOOD_SKILL + '\nSee ${CLAUDE_PLUGIN_ROOT}/templates/<name>.md\n' });
  assert.equal(r.code, 0, r.out);
});
test('error: version mismatch between manifests', () =>
  fails({ '.claude-plugin/marketplace.json': JSON.stringify({ plugins: [{ name: 'demo-plugin', version: '2.0.0' }] }) }, /version "2.0.0"/));
test('error: name mismatch between manifests', () =>
  fails({ '.claude-plugin/marketplace.json': JSON.stringify({ plugins: [{ name: 'other' }] }) }, /no plugin entry/));
test('marketplace without version only compares names', () => {
  const r = lint({ '.claude-plugin/marketplace.json': JSON.stringify({ plugins: [{ name: 'demo-plugin' }] }) });
  assert.equal(r.code, 0, r.out);
});
test('error: hook command points to a missing file', () =>
  fails({ 'hooks/h.js': null }, /hooks\/hooks.json:\d+ .*hooks\/h.js does not exist/));

test('warning: role phrasing', () => warns({ 'skills/demo/SKILL.md': GOOD_SKILL + '\nYou are an expert.\n' }, /warning .*role phrasing/));
test('warning: booster outside Limits, none inside', () => {
  const r = lint({ 'skills/demo/SKILL.md': GOOD_SKILL + '\nNEVER do x.\n\n## Limits\nNEVER do y.\n\n```\nALWAYS in code\n```\n' });
  assert.equal(r.code, 0, r.out);
  assert.equal(r.out.match(/booster/g).length, 1, r.out);
});
test('warning: long skill without references', () =>
  warns({ 'skills/demo/SKILL.md': GOOD_SKILL + 'x\n'.repeat(300) }, /300 lines/));
test('warning: description without a trigger', () =>
  warns({ 'skills/demo/SKILL.md': GOOD_SKILL.replace(/description: .*/, 'description: Does things.') }, /does not say when/));

test('error: a tool name its server does not expose, when the server has a tool list', () => {
  const tools = { 'scripts/mcp-tools.json': JSON.stringify({ srv: ['tool'] }) };
  assert.equal(lint(tools).code, 0);
  fails({ ...tools, 'skills/demo/SKILL.md': GOOD_SKILL.replace('srv__tool', 'srv__toool') }, /error skills\/demo\/SKILL.md .*"mcp__plugin_demo-plugin_srv__toool".*not exposed by "srv"/);
});
test('error: tool list names a server that .mcp.json does not declare', () =>
  fails({ 'scripts/mcp-tools.json': JSON.stringify({ srv: ['tool'], gone: ['x'] }) }, /error scripts\/mcp-tools.json .*"gone"/));
test('error: bundled servers but no tool list', () =>
  fails({ 'scripts/mcp-tools.json': null }, /error scripts\/mcp-tools.json .*missing/));
test('warning: a skill that edits files does not mention unslop, wiki skills aside', () => {
  const editor = (name, body = '') => `---\nname: ${name}\ndescription: Use when testing.\neffort: low\nallowed-tools: Read Edit\n---\n${body}`;
  const { out } = lint({
    'skills/unslop/SKILL.md': editor('unslop', '# unslop\n'),
    'skills/forgets/SKILL.md': editor('forgets'),
    'skills/calls/SKILL.md': editor('calls', 'Run unslop last.\n'),
    'skills/wiki-pages/SKILL.md': editor('wiki-pages'),
  });
  assert.deepEqual(out.match(/skills\/\S+(?= has the Edit tool)/g), ['skills/forgets/SKILL.md']);
});
