import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const HOOK = path.join(import.meta.dirname, 'orchestrate-nudge.js');
const run = (raw) => spawnSync('node', [HOOK], { input: raw, encoding: 'utf8' });
const prompt = (text) => run(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: text }));

const nudged = (text) => {
  const r = prompt(text);
  assert.equal(r.status, 0);
  const out = JSON.parse(r.stdout).hookSpecificOutput;
  assert.equal(out.hookEventName, 'UserPromptSubmit');
  assert.match(out.additionalContext, /axis-human-ai-toolbox:orchestrate/);
};
const silent = (text) => {
  const r = prompt(text);
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
};

test('nudges on a ClickUp ticket id', () => nudged('Trabajemos en el siguiente ticket 86bd6gk9w'));
test('nudges on a ClickUp URL', () => nudged('https://app.clickup.com/t/31625254/86bcepbrj'));
test('nudges on English engineering verbs', () => nudged('Fix the broken login redirect'));
test('nudges on Spanish engineering verbs', () => nudged('arreglá el tipado de los cambios'));
test('nudges on a refactor request', () => nudged('refactor the table filters'));

test('stays silent on a slash command', () => silent('/axis-human-ai-toolbox:bug-fix login'));
test('stays silent when a toolbox skill is named', () => silent('use axis-human-ai-toolbox:code-review on this'));
test('stays silent on a non-engineering prompt', () => silent('qué hora es en Buenos Aires?'));
test('stays silent on an empty prompt', () => silent(''));

test('malformed input exits 0 with no output', () => {
  const r = run('{not json');
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});
