#!/usr/bin/env node
// Structural linter for the plugin. Node built-ins only; errors exit 1, warnings exit 0.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The user's own GitHub MCP server is not bundled in .mcp.json, so it is allowlisted here.
const EXTERNAL_MCP_PREFIXES = ['mcp__github__'];

const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const problems = [];
const report = (level, file, line, msg) =>
  problems.push({ level, text: `${level} ${path.relative(root, file) || file}${line ? ':' + line : ''} ${msg}` });
const exists = (...p) => fs.existsSync(path.join(root, ...p));
const readJson = (rel) => {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    report('error', file, 0, `invalid JSON: ${e.message}`);
    return null;
  }
};
const listMd = (dir, pick) =>
  fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).flatMap(pick).filter(Boolean) : [];

// Minimal frontmatter reader: top-level `key: value`, continuation lines and `- item` lists are joined.
function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return null;
  const data = {};
  let key = null;
  for (const raw of m[1].split(/\r?\n/)) {
    const top = raw.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (top) {
      key = top[1];
      data[key] = /^[>|][+-]?$/.test(top[2]) ? '' : top[2];
    } else if (key && raw.trim()) {
      data[key] = `${data[key]} ${raw.trim().replace(/^- /, ',')}`.trim();
    }
  }
  for (const k in data) data[k] = data[k].replace(/^(["'])(.*)\1$/, '$2');
  return { data, bodyStart: m[0].split('\n').length - 1, body: text.slice(m[0].length) };
}

const toolList = (v) => (v ?? '').replace(/^\[|\]$/g, '').split(/[\s,]+/).map((t) => t.replace(/^["']|["']$/g, '')).filter(Boolean);

const plugin = readJson('.claude-plugin/plugin.json');
const market = readJson('.claude-plugin/marketplace.json');
const mcp = readJson('.mcp.json');
const servers = Object.keys(mcp?.mcpServers ?? {});
// Tool names each bundled server exposes. A name that only matches the prefix fails silently at runtime,
// so servers listed here are checked tool by tool; servers missing from the file get the prefix check only.
const TOOLS_FILE = 'scripts/mcp-tools.json';
const knownTools = readJson(TOOLS_FILE) ?? {};
// Without the file the check would switch itself off with CI still green.
if (servers.length && !exists(TOOLS_FILE))
  report('error', path.join(root, TOOLS_FILE), 0, 'missing: tool names of the servers in .mcp.json are no longer checked');
for (const s of Object.keys(knownTools))
  if (!servers.includes(s)) report('error', path.join(root, TOOLS_FILE), 0, `lists tools for "${s}", which .mcp.json does not declare`);

function checkTools(file, tools) {
  for (const t of tools.filter((t) => t.startsWith('mcp__'))) {
    if (EXTERNAL_MCP_PREFIXES.some((p) => t.startsWith(p))) continue;
    const server = plugin && servers.find((s) => t.startsWith(`mcp__plugin_${plugin.name}_${s}__`) && t.length > `mcp__plugin_${plugin.name}_${s}__`.length);
    if (!server) report('error', file, 0, `MCP tool "${t}" does not match a plugin server prefix (mcp__plugin_${plugin?.name}_<server>__<tool>) or an allowlisted external server`);
    else if (knownTools[server] && !knownTools[server].includes(t.slice(`mcp__plugin_${plugin.name}_${server}__`.length)))
      report('error', file, 0, `MCP tool "${t}" is not exposed by "${server}" (see ${TOOLS_FILE})`);
  }
}

function checkRoots(file, text) {
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^\s"'`)\]\\]+)/g)) {
      const p = m[1].replace(/[.,;:]+$/, '');
      if (/\$\{|<|\*/.test(p)) continue;
      if (!exists(p)) report('error', file, i + 1, `\${CLAUDE_PLUGIN_ROOT}/${p} does not exist`);
    }
  });
}

function styleWarnings(file, body, firstLine) {
  let fenced = false;
  let inLimits = false;
  body.split('\n').forEach((line, i) => {
    const n = firstLine + i;
    if (/^\s*(```|~~~)/.test(line)) return void (fenced = !fenced);
    if (fenced) return;
    const h = line.match(/^##\s+(.*)/);
    if (h) inLimits = /^Limits/.test(h[1]);
    if (/\bYou are an?\b|\bact as\b/i.test(line)) report('warning', file, n, 'role phrasing ("You are" / "Act as"); state the goal instead');
    const boost = !inLimits && line.match(/\b(MUST|NEVER|CRITICAL|ALWAYS|IMPORTANT)\b/);
    if (boost) report('warning', file, n, `uppercase booster "${boost[1]}" outside a "## Limits" section`);
  });
}

// Skills
const skillDirs = listMd(path.join(root, 'skills'), (e) => (e.isDirectory() ? e.name : null));
for (const dir of skillDirs) {
  const file = path.join(root, 'skills', dir, 'SKILL.md');
  if (!fs.existsSync(file)) continue;
  const text = fs.readFileSync(file, 'utf8');
  const fm = parseFrontmatter(text);
  if (!fm) { report('error', file, 1, 'missing YAML frontmatter'); checkRoots(file, text); continue; }
  const { name, description, effort } = fm.data;
  if (name !== dir) report('error', file, 0, `frontmatter name "${name ?? ''}" must equal folder "${dir}"`);
  if (!description?.trim()) report('error', file, 0, 'description is empty or missing');
  else if (!/\bwhen\b/i.test(description)) report('warning', file, 0, 'description does not say when to use the skill');
  if (!['low', 'medium', 'high'].includes(effort)) report('error', file, 0, `effort must be low|medium|high, got "${effort ?? ''}"`);
  const tools = toolList(fm.data['allowed-tools']);
  checkTools(file, tools);
  // Wiki skills edit wiki pages, not code.
  if (exists('skills', 'unslop') && tools.includes('Edit') && !dir.startsWith('wiki-') && !/\bunslop\b/.test(fm.body))
    report('warning', file, 0, 'has the Edit tool but never mentions the unslop skill, the last edit of every code-producing flow');
  checkRoots(file, text);
  styleWarnings(file, fm.body, fm.bodyStart + 1);
  if (text.split('\n').length > 300 && !fs.existsSync(path.join(root, 'skills', dir, 'references')))
    report('warning', file, 0, 'longer than 300 lines and has no references/ directory');
}

// Agents
for (const f of listMd(path.join(root, 'agents'), (e) => (e.isFile() && e.name.endsWith('.md') ? e.name : null))) {
  const file = path.join(root, 'agents', f);
  const text = fs.readFileSync(file, 'utf8');
  const fm = parseFrontmatter(text);
  if (fm) checkTools(file, toolList(fm.data.tools));
  checkRoots(file, text);
  styleWarnings(file, fm ? fm.body : text, fm ? fm.bodyStart + 1 : 1);
}

// Hooks
const hooksFile = path.join(root, 'hooks', 'hooks.json');
if (fs.existsSync(hooksFile)) checkRoots(hooksFile, fs.readFileSync(hooksFile, 'utf8'));

// Manifests
if (plugin && market) {
  const entry = (market.plugins ?? []).find((p) => p.name === plugin.name);
  const mf = path.join(root, '.claude-plugin', 'marketplace.json');
  if (!entry) report('error', mf, 0, `no plugin entry named "${plugin.name}" (plugin.json name)`);
  else if (entry.version && entry.version !== plugin.version)
    report('error', mf, 0, `version "${entry.version}" differs from plugin.json "${plugin.version}"`);
}

for (const p of problems) console.log(p.text);
const errors = problems.filter((p) => p.level === 'error').length;
console.log(`${errors} error(s), ${problems.length - errors} warning(s)`);
process.exit(errors ? 1 : 0);
