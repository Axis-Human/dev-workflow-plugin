#!/usr/bin/env node
// UserPromptSubmit hook: points engineering prompts at the `orchestrate` skill.
//
// The session's agent picks skills from their description, but a long user or
// project CLAUDE.md can outweigh that and the toolbox goes unused. When the
// prompt looks like engineering work, this adds one line of context asking the
// agent to start with `axis-human-ai-toolbox:orchestrate`. It never blocks the
// prompt and never writes or sends its text anywhere; it only matches it in memory.
// It runs on every matching turn on purpose: the line is short and says to skip
// it when a toolbox skill is already running, and the hook keeps no state.
//
// Rules this file keeps:
//   1. Stdout is model context on UserPromptSubmit: print only the JSON below.
//   2. Never fail the session: every path exits 0.

const fs = require('fs');
const path = require('path');

const SKILL = 'axis-human-ai-toolbox:orchestrate';

// `\b` and `\w` are ASCII-only in JavaScript, so a word ending in an accent
// ("Revisá", "corregí") has no boundary. These letter-aware edges replace them.
const START = '(?<![\\p{L}\\p{N}_])';
const END = '(?![\\p{L}\\p{N}_])';
const word = (alternatives) => new RegExp(`${START}(${alternatives.join('|')})${END}`, 'iu');

// A ClickUp task id (86bd6gjyf), a CU-<id> branch name or a ClickUp URL.
const TICKET = /(\bCU-[a-z0-9]{6,}\b|app\.clickup\.com\/t\/|\b86[a-z0-9]{7}\b)/i;

// Engineering verbs and nouns, English and Spanish. Stems end before any
// accented letter, and `\p{L}*` takes the rest of the word.
const WORK = word([
  'implement\\p{L}*', 'fix(es|ed|ing)?', 'bug\\p{L}*', 'refactor\\p{L}*', 'feature', 'ticket',
  'pull request', 'PR', 'code review', 'review\\p{L}*', 'tests?', 'e2e', 'deploy\\p{L}*',
  'build', 'migrat\\p{L}*', 'endpoint', 'components?', 'hotfix',
  'arregl\\p{L}*', 'correg\\p{L}*', 'corrig\\p{L}*', 'funcionalidad', 'revis\\p{L}*',
  'prueba\\p{L}*', 'componentes?', 'migraci\\p{L}*',
]);

// A prompt that opens with a question word asks, it does not ask for work.
const QUESTION = new RegExp(
  `^[¿¡\\s]*(how|what|why|where|which|who|c[oó]mo|qu[eé]|por qu[eé]|d[oó]nde|cu[aá]l\\p{L}*|qui[eé]n)${END}`,
  'iu'
);
// "when" / "cuándo" also open conditional orders ("When the build fails, fix
// it"), so they count as a question only when the prompt ends in "?".
const CONDITIONAL = new RegExp(`^[¿¡\\s]*(when|cu[aá]ndo)${END}`, 'iu');

// Skill folder names, so "the code-review skill" or "skill bug-fix" counts as
// naming one. Only the folder list is read; an unreadable folder only loses this check.
function skillNames() {
  try {
    return fs.readdirSync(path.join(__dirname, '..', 'skills'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name); // folder names are [a-z0-9-], safe inside a regex
  } catch {
    return [];
  }
}

/**
 * Tells whether the prompt already names a toolbox skill: its full id, or a
 * skill name next to the word "skill" ("use the code-review skill", "skill bug-fix",
 * "la skill de bug-fix").
 * @param {string} text The trimmed prompt.
 * @param {string[]} names Skill names, regex-escaped.
 * @returns {boolean} True when a skill is named.
 */
function namesSkill(text, names) {
  if (text.includes('axis-human-ai-toolbox:')) return true;
  if (!names.length) return false;
  const name = `(${names.join('|')})`;
  return new RegExp(`${START}(skills?\\s+(de\\s+)?${name}|${name}\\s+skills?)${END}`, 'iu').test(text);
}

/**
 * Decides whether a prompt is engineering work that should start with orchestrate.
 * @param {string} prompt The user's prompt text.
 * @param {string[]} [names] Skill names; defaults to the plugin's `skills/` folders.
 * @returns {boolean} True when the nudge should be added.
 */
function shouldNudge(prompt, names = skillNames()) {
  const text = String(prompt || '').trim();
  if (!text) return false;
  // A typed slash command already chose its skill or command.
  if (text.startsWith('/')) return false;
  if (namesSkill(text, names)) return false;
  if (TICKET.test(text)) return true;
  if (QUESTION.test(text)) return false;
  if (CONDITIONAL.test(text) && text.endsWith('?')) return false;
  return WORK.test(text);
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
