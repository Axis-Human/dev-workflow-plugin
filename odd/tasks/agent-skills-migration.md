Objective: migrate axis-human-ai-toolbox from regex router + fixed JS workflows + role sub-agents to one agent with skills, runtime guards and deterministic checks.
Branch: feat/agent-skills-migration (from chore/plugin-eval-baseline). Delivery: ask-on-risk; never push to main. Test runner: `node --test`.
Plan source: https://claude.ai/artifact/192XFKT5Y269Y7HAGBQD83 (slug 011ee347-ecd9-438d-902d-bb180ec2e420).

## Specs

- S1 (phase 0) Fix MCP tool prefixes: "Arreglar prefijos de tools MCP." Exit: "0 tools MCP con nombre inválido." Plugin servers are exposed as `mcp__plugin_axis-human-ai-toolbox_<server>__*`; `mcp__github__*` belongs to the user's own server and stays.
- S2 (phase 1) "lint-plugin.mjs + GitHub Action." Lint checks: "Frontmatter válido (name = carpeta, description con disparador, effort low|medium|high); tools en allowed-tools que existan con el prefijo real; rutas ${CLAUDE_PLUGIN_ROOT} que existan; plugin.json y marketplace.json con el mismo nombre y versión; comandos de hooks.json que apunten a archivos reales." Style warnings: "“You are”/“Act as”, boosters en mayúsculas fuera de una sección de límites, y skills de más de ~300 líneas sin references/."
- S3 (phase 1) "Hooks PreToolUse con sus razones." Block: "push o commit directo a main/master; escritura en .env, credenciales y claves; rm -rf fuera del proyecto; merge de PRs. Cada bloqueo devuelve la razón al agente." Exit: "cada guard probado con un caso que bloquea y uno que deja pasar."
- S4 (phase 1 + 4) "Tests de telemetry.js" ("parseo de transcripts fixture, ventana temporal, nunca escribir en stdout") and new fields "skill, workflow_run, organization_uuid, billing_type, seat_tier" with `schema_version`; "Enviar solo IDs y tiers, nunca email ni nombre"; old records keep being readable.
- S5 (phase 2) "Fusionar el cuerpo de cada agente en su skill. Reescribir en objetivo, por qué, listo cuando y límites. Crear bug-fix, feature-discovery, tests-primero y e2e-tests." Exit: "Lint sin warnings de rol ni boosters". Template: description = trigger; sections Objetivo / Por qué así / Listo cuando / Límites (y su razón) / Recursos (written in English, the repo's artifact language). Long skills move detail to `references/`.
- S6 (phase 3) "Borrar agents/, workflows/ y el router. orchestrate queda como skill corta; /quick-task y otros como alias." Plus: drop pinned models, clean the `.claude/workflows/` copies left in client repos, update evals cases 11–14 that ask for the Workflow tool.
- S7 (phase 4) "Skill report-problem" that writes to `.claude/toolbox-reports/` (and the telemetry spool).
- S8 (phase 5, code side only) "Actualizar README, CLAUDE.md, install.sh y docs", version 3.0.0 with CHANGELOG and a migration note. Beta channel and the two-week trial are human steps, out of scope here.

Assumptions: phase 0 baseline is the partial one in `evals/baselines/v2.5.0/`; the user asked not to run more benchmarks, so phase 2/3 eval exit criteria stay pending. Dashboard-side changes are out of this repo.

## Tasks

- T1 S1 inline — done: clickup (15 tools) and playwright-test (32) renamed to the runtime prefix; 2 nonexistent playwright tools removed
- T2 S2 delegated — done: scripts/lint-plugin.mjs + 16 tests + CI workflow
- T3 S3 delegated — done: hooks/guard.js + 6 tests, registered as PreToolUse
- T4 S4 delegated — done: 9 tests; schema_version 2, skill, workflow_run, organization_uuid, billing_type, seat_tier
- T5 S5, S7 delegated (4 parallel writers) — done: 2f550d0 wiki, a358272 product, 60d479b design+e2e, 612ee2c engineering+report-problem; lint 0 errors 0 warnings
- T6 S6, S8 — 2f18858 removal + CLAUDE.md + install.sh + 3.0.0 + evals 11–14; README + CHANGELOG done (delegated, context backstop)

## Log

- L1 2026-12-13 user: "Okey, ahora debemos implementar el plan de migracion del plugin https://claude.ai/artifact/192XFKT5Y269Y7HAGBQD83?sk=lWbDIyvWXnyBpJAvSZ_k0A Asegurate de hacerlo en su propia rama y no publicarlo a main."
- L2 2026-12-13 user (earlier): no more benchmark runs ("Ya no quiero que corra mas, me costo tres limites de 5h diarios ayer").
- L3 2026-12-13 checks after 2f18858: `node scripts/lint-plugin.mjs` 0 errors 0 warnings; `node --test` over scripts/hooks/skills 53 pass 0 fail. Eval exit criteria (score/cost vs baseline) not run, per L2.
