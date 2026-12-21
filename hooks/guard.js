#!/usr/bin/env node
// PreToolUse guard. Stops a few irreversible or human-owned actions and always
// says why, so the agent can explain it or pick another route.
//   1. push/commit straight to main/master      (deny)
//   2. writes to secrets (.env, keys, credential files)  (deny)
//   3. rm -r outside the project                (deny)
//   4. merging PRs                              (ask: the user may approve it)
// Allowed = no stdout, exit 0. A guard bug must never block work, so invalid
// input or any exception also allows (one line on stderr).
'use strict';
const path = require('path');
const { execFileSync } = require('child_process');

const SAFE_ENV = /^\.env\.(example|sample|template)$/;
const SECRET = /^(\.env(\..+)?|.+\.pem|.+\.key|id_rsa.*|id_ed25519.*|credentials\.json|\.npmrc|\.netrc)$/;
const isSecret = (p) => {
  const b = path.basename(String(p).replace(/^['"]|['"]$/g, ''));
  return !SAFE_ENV.test(b) && SECRET.test(b);
};

// Each rule carries the decision the hook returns and the reason the agent reads.
// `deny` is final; `ask` puts the call to the user, who approves it or not — so a
// merge the user has okayed goes through, and an unattended session merges nothing.
const R = {
  main: { decision: 'deny', reason: 'Changes reach the default branch (main/master) only through a reviewed pull request. Work on a feature branch and open a PR instead.' },
  secret: { decision: 'deny', reason: 'Secrets (.env files, private keys, credentials) are managed by people, never written by the agent. Ask the user to change them.' },
  rm: { decision: 'deny', reason: 'Deleting outside the project can destroy work that is not under version control here. Delete only paths inside the project.' },
  merge: { decision: 'ask', reason: 'Merging a pull request is the user\'s call: it needs their OK on this call. If they are not there to give it, leave the PR open and ask them to merge it.' },
};

function currentBranch(cwd) {
  try {
    return execFileSync('git', ['-C', cwd, 'rev-parse', '--abbrev-ref', 'HEAD'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch { return ''; } // git failed: allow
}
const MAIN = /^(main|master)$/;
// `branch` is the branch an earlier `git switch/checkout` in the same command moved to.
const onMain = (cwd, branch) => MAIN.test(branch ?? currentBranch(cwd));

// Prefixes that still run the command after them: sudo, env, nohup, command, time, VAR=value.
// shortcut: wrapper flags with a value (`sudo -u root`) are not skipped; add them if they show up.
const WRAPPERS = new Set(['sudo', 'env', 'nohup', 'command', 'time']);
const unwrap = (t) => {
  let i = 0;
  while (i < t.length && (WRAPPERS.has(t[i]) || /^\w+=/.test(t[i]) || (i > 0 && t[i].startsWith('-')))) i++;
  return t.slice(i);
};
// Commands whose last argument is where they write.
const COPIES = new Set(['cp', 'mv', 'install', 'ln']);

// shortcut: whitespace tokenizer that strips quotes; no escapes, subshells or
// `bash -c "..."` unwrapping. Upgrade to a real shell parser if bypasses matter.
const segments = (cmd) => cmd.split(/&&|\|\||;|\||\n/).map((s) => s.trim()).filter(Boolean);
const tokens = (seg) => (seg.match(/"[^"]*"|'[^']*'|\S+/g) || []).map((t) => t.replace(/^(["'])(.*)\1$/, '$2'));

function checkGit(t, cwd, branch) {
  // shortcut: global options like `-C dir` / `-c k=v` are skipped, but the branch
  // check still looks at cwd rather than the -C directory.
  let i = 1;
  while (i < t.length && t[i].startsWith('-')) i += (t[i] === '-C' || t[i] === '-c') ? 2 : 1;
  const sub = t[i];
  const args = t.slice(i + 1).filter((a) => !a.startsWith('-'));
  if (sub === 'commit') return onMain(cwd, branch) ? R.main : null;
  if (sub !== 'push') return null;
  if (args.some((a) => /^\+?(.*:)?(refs\/heads\/)?(main|master)$/.test(a))) return R.main;
  // bare push, or HEAD / remote only: pushes the current branch
  if (args.length <= 1 || args.includes('HEAD')) return onMain(cwd, branch) ? R.main : null;
  return null;
}

function checkRm(t, cwd) {
  const flags = t.slice(1).filter((a) => a.startsWith('-'));
  const short = flags.filter((f) => !f.startsWith('--')).join('');
  const rec = /[rR]/.test(short) || flags.includes('--recursive');
  // -f does not change the risk of deleting a tree outside the project.
  if (!rec) return null;
  for (const p of t.slice(1).filter((a) => !a.startsWith('-'))) {
    if (/^(~|\$HOME|\$\{HOME\})/.test(p) || p === '/') return R.rm;
    const rel = path.relative(cwd, path.resolve(cwd, p));
    if (rel === '..' || rel.startsWith('..' + path.sep) || path.isAbsolute(rel)) return R.rm;
  }
  return null;
}

// The branch a `git switch <b>` / `git checkout <b>` moves to; undefined when it does not move.
function switchedTo(t) {
  if (t[0] !== 'git' || !['switch', 'checkout'].includes(t[1]) || t.includes('--')) return undefined;
  const rest = t.slice(2);
  if (rest.some((a) => /^-[bBc]$|^--(create|orphan)$/.test(a))) return rest.filter((a) => !a.startsWith('-'))[0];
  return rest.find((a) => !a.startsWith('-'));
}

function checkBash(cmd, cwd) {
  let branch;
  for (const seg of segments(cmd)) {
    const t = unwrap(tokens(seg));
    if (t[0] === 'git') { const r = checkGit(t, cwd, branch); if (r) return r; }
    const to = switchedTo(t);
    if (to !== undefined) branch = to;
    if (COPIES.has(t[0])) {
      const dest = t.slice(1).filter((a) => !a.startsWith('-')).pop();
      if (dest && isSecret(dest)) return R.secret;
    }
    if (t[0] === 'rm') { const r = checkRm(t, cwd); if (r) return r; }
    if (t[0] === 'gh' && t[1] === 'pr' && t[2] === 'merge') return R.merge;
    // The same merge through the REST API: PUT on .../pulls/<n>/merge (a GET only asks whether it is merged).
    if (t[0] === 'gh' && t[1] === 'api' && t.some((x) => /pulls\/\d+\/merge(\/|\?|$)/.test(x))
      && t.some((x, i) => /^(-XPUT|--method=PUT)$/i.test(x) || (/^(-X|--method)$/.test(x) && /^put$/i.test(t[i + 1] || '')))) return R.merge;
    // redirections and tee into secret files (`>`, `>>`, `tee [-a] file`)
    for (const m of seg.matchAll(/(?:>>?|\btee(?:\s+-a)?)\s*(\S+)/g)) if (isSecret(m[1])) return R.secret;
  }
  return null;
}

function decide(input) {
  const { tool_name: name = '', tool_input: ti = {}, cwd = process.cwd() } = input;
  if (/merge_pull_request$/.test(name)) return R.merge;
  if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(name)) {
    return isSecret(ti.file_path || ti.notebook_path || '') ? R.secret : null;
  }
  if (name === 'Bash' && typeof ti.command === 'string') return checkBash(ti.command, cwd);
  return null;
}

let raw = '';
process.stdin.on('data', (d) => { raw += d; });
process.stdin.on('end', () => {
  try {
    const rule = decide(JSON.parse(raw));
    if (rule) {
      process.stdout.write(JSON.stringify({ hookSpecificOutput: {
        hookEventName: 'PreToolUse', permissionDecision: rule.decision, permissionDecisionReason: rule.reason } }));
    }
  } catch (e) {
    process.stderr.write(`guard: ignored internal error: ${e && e.message}\n`);
  }
  process.exit(0);
});
