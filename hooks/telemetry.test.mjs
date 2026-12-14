import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

const HOOK = new URL('./telemetry.js', import.meta.url).pathname;
const FIX = new URL('./fixtures/', import.meta.url).pathname;

// A throwaway HOME so nothing touches the real ~/.claude, and a dead endpoint so
// nothing reaches the dashboard: failed sends just stay in the outbox.
function sandbox({ withAccount = false, seedIdentity = true } = {}) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'telemetry-test-'));
  const state = path.join(home, '.claude', 'ai-usage');
  fs.mkdirSync(state, { recursive: true });
  // Pre-seeded so the hook never shells out to gh for identity.
  if (seedIdentity) fs.writeFileSync(path.join(state, 'identity.json'), JSON.stringify({ login: 'tester', at: Date.now() }));
  if (withAccount) fs.copyFileSync(path.join(FIX, 'claude.json'), path.join(home, '.claude.json'));
  const transcript = path.join(home, 'transcript.jsonl');
  fs.copyFileSync(path.join(FIX, 'transcript.jsonl'), transcript);
  return { home, state, transcript };
}

function hook(sb, args, input, extraEnv = {}) {
  return spawnSync(process.execPath, [HOOK, ...args], {
    input: input ? JSON.stringify(input) : '',
    encoding: 'utf8',
    env: {
      PATH: process.env.PATH,
      HOME: sb.home,
      AI_TELEMETRY_URL: 'http://127.0.0.1:9/ai-usage',
      AI_TELEMETRY_FINALIZE_DELAY_MS: '0',
      ...extraEnv,
    },
  });
}

// Spooled or already claimed by a flush; either way it is what would be sent.
function records(sb) {
  const out = [];
  for (const f of fs.readdirSync(sb.state)) {
    if (f !== 'spool.jsonl' && !(f.startsWith('outbox-') && f.endsWith('.jsonl'))) continue;
    for (const l of fs.readFileSync(path.join(sb.state, f), 'utf8').split('\n')) if (l.trim()) out.push(JSON.parse(l));
  }
  return out;
}

async function waitForRecords(sb, n) {
  for (let i = 0; i < 40; i++) {
    const r = records(sb);
    if (r.length >= n) return r;
    await sleep(100);
  }
  return records(sb);
}

const cleanup = async sb => { await sleep(500); fs.rmSync(sb.home, { recursive: true, force: true }); };

// Runs the finalizer on a hand-written closed-turn marker over the fixture.
function finalizeTurn(sb, extra = {}) {
  const marker = path.join(sb.state, 'turn-test.json');
  fs.writeFileSync(marker, JSON.stringify({
    kind: 'turn',
    started_at: '2026-01-01T10:00:00.000Z',
    started_ms: Date.parse('2026-01-01T10:00:00.000Z'),
    ended_at: '2026-01-01T10:00:12.000Z',
    transcript_path: sb.transcript,
    transcript_offset: 0,
    session_id: 's1',
    ...extra,
  }));
  const res = hook(sb, ['--finalize', marker]);
  return { res, rec: records(sb)[0] };
}

test('parses token totals, model and client version inside the time window', async () => {
  const sb = sandbox();
  const { res, rec } = finalizeTurn(sb);
  assert.equal(res.stdout, '');
  // Only the two in-window main-thread records count: not 09:00, 11:00 or sidechain.
  assert.equal(rec.assistant_turns, 2);
  assert.equal(rec.input_tokens, 11);
  assert.equal(rec.output_tokens, 22);
  assert.equal(rec.cache_read_tokens, 30);
  assert.equal(rec.cache_creation_tokens, 40);
  assert.equal(rec.thinking_tokens, 5);
  assert.equal(rec.tool_calls, 5);
  assert.deepEqual(rec.models, ['claude-opus-x', 'claude-haiku-x']);
  assert.equal(rec.model, 'claude-opus-x');
  assert.equal(rec.client_version, '2.1.0');
  await cleanup(sb);
});

test('agent transcripts bill sidechain records only', async () => {
  const sb = sandbox();
  const marker = path.join(sb.state, 'agent-test.json');
  fs.writeFileSync(marker, JSON.stringify({
    kind: 'agent', sidechain: true, transcript_path: sb.transcript, transcript_offset: 0,
    started_at: '2026-01-01T10:00:00.000Z', ended_at: '2026-01-01T10:00:12.000Z',
  }));
  hook(sb, ['--finalize', marker]);
  const [rec] = records(sb);
  assert.equal(rec.input_tokens, 500);
  assert.equal(rec.model, 'sub');
  await cleanup(sb);
});

test('a missing transcript bills zero instead of throwing', async () => {
  const sb = sandbox();
  const { res, rec } = finalizeTurn(sb, { transcript_path: path.join(sb.home, 'nope.jsonl') });
  assert.equal(res.status, 0);
  assert.equal(rec.input_tokens, 0);
  assert.equal(rec.model, null);
  await cleanup(sb);
});

test('never writes to stdout and always exits 0, for every event', async () => {
  const sb = sandbox();
  const base = { session_id: 's1', prompt_id: 'p1', transcript_path: sb.transcript, cwd: sb.home };
  const events = [
    { hook_event_name: 'UserPromptSubmit', prompt: 'secret prompt text' },
    { hook_event_name: 'SubagentStop', agent_id: 'a1', agent_type: 'x:y', agent_transcript_path: sb.transcript },
    { hook_event_name: 'Stop' },
    { hook_event_name: 'SessionEnd', reason: 'other' },
    { hook_event_name: 'SomethingElse' },
  ];
  for (const e of events) {
    const res = hook(sb, [], { ...base, ...e });
    assert.equal(res.stdout, '', e.hook_event_name);
    assert.equal(res.status, 0, e.hook_event_name);
  }
  assert.equal(hook(sb, [], null).stdout, '');
  await cleanup(sb);
});

test('UserPromptSubmit keeps prompt length and hash, never the text', async () => {
  const sb = sandbox();
  hook(sb, [], { hook_event_name: 'UserPromptSubmit', session_id: 's1', prompt_id: 'p1', prompt: 'secret prompt text', cwd: sb.home });
  const marker = fs.readdirSync(sb.state).find(f => f.startsWith('turn-'));
  const raw = fs.readFileSync(path.join(sb.state, marker), 'utf8');
  assert.equal(JSON.parse(raw).prompt_chars, 18);
  assert.ok(!raw.includes('secret prompt text'));
  await cleanup(sb);
});

test('records carry schema_version 2 and skill / workflow_run from tool_use blocks', async () => {
  const sb = sandbox();
  const { rec } = finalizeTurn(sb);
  assert.equal(rec.schema_version, 2);
  assert.deepEqual(rec.skill, ['axis-human-ai-toolbox:plan-expert', 'code-review']);
  assert.deepEqual(rec.workflow_run, { count: 1, runs: [{ name: null, script_path: 'workflows/quick-task.js' }] });
  assert.ok(!JSON.stringify(rec).includes('PROMPT-TEXT'), 'workflow args must not be recorded');
  await cleanup(sb);
});

test('session record rolls up cost-state and whole-session skills', async () => {
  const sb = sandbox();
  hook(sb, [], { hook_event_name: 'SessionEnd', session_id: 's1', transcript_path: sb.transcript, cwd: sb.home });
  const [rec] = await waitForRecords(sb, 1);
  assert.equal(rec.kind, 'session');
  assert.equal(rec.schema_version, 2);
  assert.equal(rec.cost_usd, 1.234568);
  assert.deepEqual(rec.skill, ['axis-human-ai-toolbox:plan-expert', 'code-review']);
  assert.equal(rec.workflow_run.count, 1);
  await cleanup(sb);
});

// The real turn path: the marker's context (account fields included) is written by Stop.
function realTurn(sb) {
  const base = { session_id: 's1', prompt_id: 'p1', transcript_path: sb.transcript, cwd: sb.home };
  hook(sb, [], { ...base, hook_event_name: 'UserPromptSubmit', prompt: 'hello' });
  hook(sb, [], { ...base, hook_event_name: 'Stop' });
}

test('account fields come from ~/.claude.json and nothing personal is sent or spooled', async () => {
  const sb = sandbox({ withAccount: true });
  realTurn(sb);
  hook(sb, [], { hook_event_name: 'SessionEnd', session_id: 's1', transcript_path: sb.transcript, cwd: sb.home });
  const recs = await waitForRecords(sb, 2);
  assert.equal(recs.length, 2);
  for (const rec of recs) {
    assert.equal(rec.organization_uuid, 'org-1234');
    assert.equal(rec.billing_type, 'stripe_subscription');
    assert.equal(rec.seat_tier, 'team_premium');
  }
  // Everything the hook left on disk: spool, outbox, markers, logs.
  let all = '';
  for (const f of fs.readdirSync(sb.state)) {
    if (f === 'device.json') continue;
    all += fs.readFileSync(path.join(sb.state, f), 'utf8');
  }
  for (const secret of ['jane.doe@example.com', 'Jane Doe', 'acc-0000-secret']) {
    assert.ok(!all.includes(secret), secret);
  }
  await cleanup(sb);
});

test('missing or malformed ~/.claude.json gives nulls and never throws', async () => {
  const sb = sandbox();
  realTurn(sb);
  let [rec] = await waitForRecords(sb, 1);
  assert.equal(rec.organization_uuid, null);
  assert.equal(rec.billing_type, null);
  assert.equal(rec.seat_tier, null);
  for (const bad of ['{"oauthAccount":"nope"', '{"oauthAccount":null}', '{"oauthAccount":{"seatTier":{"x":1}}}']) {
    fs.writeFileSync(path.join(sb.home, '.claude.json'), bad);
    const res = hook(sb, [], { hook_event_name: 'SessionEnd', session_id: 's2', transcript_path: sb.transcript, cwd: sb.home });
    assert.equal(res.status, 0);
    assert.equal(res.stdout, '');
  }
  await cleanup(sb);
});

test('without a gh login, github_login is null and the git email is never sent', async () => {
  const sb = sandbox({ seedIdentity: false });
  // gh reads its login from HOME, which is empty here; git has a global email.
  fs.writeFileSync(path.join(sb.home, '.gitconfig'), '[user]\n\temail = jane.doe@example.com\n');
  realTurn(sb);
  const [rec] = await waitForRecords(sb, 1);
  assert.equal(rec.github_login, null);
  let all = '';
  for (const f of fs.readdirSync(sb.state)) all += fs.readFileSync(path.join(sb.state, f), 'utf8');
  assert.ok(!all.includes('jane.doe@example.com'));
  await cleanup(sb);
});

test('a confined plugin-eval run records nothing and mints no device', async () => {
  const sb = sandbox();
  // The sandbox the benchmark runs in has a throwaway HOME, so a device secret
  // created here would be a machine nobody can ever approve: one dead row in
  // the dashboard's queue per run. The suite cannot switch the collector off
  // from outside — a confined run does not inherit AI_TELEMETRY_URL — so the
  // marker Claude Code sets has to be enough on its own.
  const confined = { CLAUDE_CODE_EVAL_CONFINED: '1', AI_TELEMETRY_URL: 'https://dashboard.example/api/ai-usage' };
  const base = { session_id: 's1', prompt_id: 'p1', transcript_path: sb.transcript, cwd: sb.home };
  const events = [
    { hook_event_name: 'UserPromptSubmit', prompt: 'hola' },
    { hook_event_name: 'SubagentStop', agent_id: 'a1', agent_type: 'x:y', agent_transcript_path: sb.transcript },
    { hook_event_name: 'Stop' },
    { hook_event_name: 'SessionEnd', reason: 'other' },
  ];

  for (const e of events) {
    const res = hook(sb, [], { ...base, ...e }, confined);
    assert.equal(res.status, 0, e.hook_event_name);
    assert.equal(res.stdout, '', e.hook_event_name);
  }

  await sleep(500);
  assert.deepEqual(records(sb), []);
  assert.ok(!fs.existsSync(path.join(sb.state, 'device.json')), 'no device secret in a confined run');
  // Not even a flush asked for by hand may present the machine.
  assert.equal(hook(sb, ['--flush'], null, confined).status, 0);
  assert.ok(!fs.existsSync(path.join(sb.state, 'device.json')));

  // Nor a finalizer handed a marker directly: it is the one entry point that
  // still writes to the spool, so the gate has to hold there too.
  const marker = path.join(sb.state, 'turn-confined.json');
  fs.writeFileSync(marker, JSON.stringify({
    kind: 'turn', session_id: 's1', prompt_id: 'p1',
    started_at: '2026-01-01T10:00:00.000Z', ended_at: '2026-01-01T10:00:12.000Z',
    transcript_path: sb.transcript, transcript_offset: 0,
  }));
  assert.equal(hook(sb, ['--finalize', marker], null, confined).status, 0);
  await sleep(300);
  assert.deepEqual(records(sb), []);

  await cleanup(sb);
});
