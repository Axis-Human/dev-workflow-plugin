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
// Words ending in an accent have no ASCII \b; these pin the letter-aware edges.
test('nudges on voseo "Revisá"', () => nudged('Revisá los cambios sin commitear antes de que lo suba.'));
test('nudges on voseo "corregí"', () => nudged('corregí el tipado'));
test('nudges on "revisión"', () => nudged('hacé una revisión del módulo'));
test('nudges on a request that ends in a question mark', () => nudged('¿podés arreglar el login?'));

test('stays silent when a skill is named by its short name', () => {
  silent('usá el skill bug-fix para esto');
  silent('use the code-review skill on this');
  silent('usá la skill de bug-fix para esto');
});
test('stays silent on a question that opens with a question word', () => {
  silent('¿Cómo funciona el deploy en prod?');
  silent('how do I run the tests?');
});
test('treats "when" / "cuándo" as a question only with a question mark', () => {
  silent('When do we deploy the build?');
  silent('¿Cuándo corren los tests?');
  nudged('When the build fails, fix it');
  nudged('Cuando falle el build, arreglalo');
});
test('does not read "fixture" as the verb fix', () => silent('update the fixture'));

test('stays silent on a slash command', () => silent('/axis-human-ai-toolbox:bug-fix login'));
test('stays silent when a toolbox skill is named', () => silent('use axis-human-ai-toolbox:code-review on this'));
test('stays silent on a non-engineering prompt', () => silent('qué hora es en Buenos Aires?'));
test('stays silent on an empty prompt', () => silent(''));

test('malformed input exits 0 with no output', () => {
  const r = run('{not json');
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});
