#!/usr/bin/env node
// UserPromptSubmit hook: points engineering prompts at the `orchestrate` skill.
//
// The session's agent picks skills from their description, but a long user or
// project CLAUDE.md can outweigh that and the toolbox goes unused. When the
// prompt looks like engineering work, this adds one line of context asking the
// agent to start with `axis-human-ai-toolbox:orchestrate`. It never blocks the
// prompt and never reads or stores its text anywhere.
//
// Rules this file keeps:
//   1. Stdout is model context on UserPromptSubmit: print only the JSON below.
//   2. Never fail the session: every path exits 0.

const SKILL = 'axis-human-ai-toolbox:orchestrate';

// A ClickUp task id (86bd6gjyf), a CU-<id> branch name or a ClickUp URL.
const TICKET = /(\bCU-[a-z0-9]{6,}\b|app\.clickup\.com\/t\/|\b86[a-z0-9]{7}\b)/i;

// Engineering verbs and nouns, English and Spanish.
const WORK = new RegExp(
  '\\b(' +
    [
      'implement\\w*', 'fix\\w*', 'bug\\w*', 'refactor\\w*', 'feature', 'ticket',
      'pull request', 'PR', 'code review', 'review', 'tests?', 'e2e', 'deploy\\w*',
      'build', 'migrat\\w*', 'endpoint', 'component', 'hotfix',
      'implementa\\w*', 'arregl\\w*', 'corregi\\w*', 'corrig\\w*', 'refactoriz\\w*',
      'funcionalidad', 'revis[aá]\\w*', 'prueba\\w*', 'componente', 'migraci[oó]n',
    ].join('|') +
    ')\\b',
  'i'
);

/**
 * Decides whether a prompt is engineering work that should start with orchestrate.
 * @param {string} prompt The user's prompt text.
 * @returns {boolean} True when the nudge should be added.
 */
function shouldNudge(prompt) {
  const text = String(prompt || '').trim();
  if (!text) return false;
  // A typed slash command already chose its skill or command.
  if (text.startsWith('/')) return false;
  if (text.includes('axis-human-ai-toolbox:')) return false;
  return TICKET.test(text) || WORK.test(text);
}

function main() {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (c) => (raw += c));
  process.stdin.on('end', () => {
    try {
      const { prompt } = JSON.parse(raw || '{}');
      if (!shouldNudge(prompt)) return;
      process.stdout.write(
        JSON.stringify({
          hookSpecificOutput: {
            hookEventName: 'UserPromptSubmit',
            additionalContext:
              `This prompt looks like engineering work. Unless a toolbox skill is already running for it in this session, ` +
              `invoke the \`${SKILL}\` skill first; it sets up project context, ticket and branch, then picks the right skill. ` +
              `If the request is only a question or a lookup, answer it directly instead.`,
          },
        })
      );
    } catch {
      // Malformed input: add nothing, never break the turn.
    }
  });
}

if (require.main === module) main();
module.exports = { shouldNudge };
