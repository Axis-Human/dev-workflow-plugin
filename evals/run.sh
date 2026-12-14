#!/usr/bin/env bash
# Runs the benchmark suite against this checkout of the plugin.
#
# A full run is stored in the repository under evals/baselines/v<plugin version>/,
# so every result stays tied to the plugin version it measured.
# The whole suite rarely fits in one 5-hour usage window, so a baseline can also be stored
# in two halves: `--tag plain` and `--tag command` each go to evals/baselines/v<version>/<tag>/.
# Any other partial run (--case, --runs, other tags) is a pilot: it goes to the git-ignored
# evals/results/ so it never replaces a baseline.
#
# Usage: evals/run.sh [--tag plain|command] [extra claude plugin eval flags]
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
version="$(node -p "require(process.argv[1]).version" "$root/.claude-plugin/plugin.json")"
commit="$(git -C "$root" rev-parse HEAD)"
dirty="$(git -C "$root" status --porcelain -- . ':!evals/results' ':!evals/baselines' | wc -l | tr -d ' ')"

partial=false
half=""
if [ "$#" -eq 2 ] && [ "$1" = --tag ] && { [ "$2" = plain ] || [ "$2" = command ]; }; then
  half="$2"
else
  for arg in "$@"; do
    case "$arg" in --case|--case=*|--tag|--tag=*|--runs|--runs=*) partial=true ;; esac
  done
fi

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
baseline=""
if $partial; then
  out="$root/evals/results/pilot-v$version-$stamp"
else
  baseline="$root/evals/baselines/v$version${half:+/$half}"
  # Write into the ignored results folder first; only a finished run becomes the baseline.
  out="$root/evals/results/run-v$version-$stamp"
  if [ "$dirty" != "0" ]; then
    echo "The checkout has uncommitted changes: commit them first, so the baseline matches a commit." >&2
    exit 1
  fi
  if [ -e "$baseline" ] || { [ -z "$half" ] && [ -e "$root/evals/baselines/v$version" ]; } || { [ -n "$half" ] && [ -e "$root/evals/baselines/v$version/aggregate-result.json" ]; }; then
    echo "A baseline for v$version already exists at $baseline. Bump the plugin version, or delete that folder to replace it." >&2
    exit 1
  fi
fi
mkdir -p "$out"

# Keep benchmark runs out of the real usage dashboard (case.yaml may only set EVAL_* variables).
#
# This export alone does not do it: `claude plugin eval` confines each run and
# builds its environment from scratch, so the hooks inside a run never see
# anything exported here. The guard that actually holds is in
# hooks/telemetry.js, which goes inert on CLAUDE_CODE_EVAL_CONFINED. This stays
# for the unconfined paths, and so a stray collector has somewhere harmless to
# post.
export AI_TELEMETRY_URL="http://127.0.0.1:9/ai-usage"
# Headless sessions only get the Workflow tool when this is set; the agent may still launch dynamic workflows.
# Same caveat: a confined run does not inherit it, so do not read a benchmark
# result as evidence about workflow tooling.
export CLAUDE_CODE_WORKFLOWS=1

started="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
status=0
claude plugin eval "$root" \
  --ablation with-without \
  --scaffold \
  --allow-tools Bash Write Edit Workflow mcp__plugin_axis-human-ai-toolbox_clickup \
  --judge-model sonnet \
  --no-publish \
  --output-dir "$out" \
  --report "$out/report.html" \
  "$@" || status=$?

node -e '
const [file, ...v] = process.argv.slice(1);
const [plugin_version, commit, claude_version, started, exit_code, args] = v;
require("fs").writeFileSync(file, JSON.stringify({
  plugin_version, commit, claude_version, started,
  finished: new Date().toISOString(),
  exit_code: Number(exit_code),
  extra_args: JSON.parse(args),
}, null, 2) + "\n");
' "$out/run-info.json" "$version" "$commit" "$(claude --version)" "$started" "$status" "$(node -p 'JSON.stringify(process.argv.slice(1))' -- "$@")"

# Exit 0 means every case passed and 1 that some scored below the threshold, but eval also exits 1
# when it fails before running anything, so a run only counts once aggregate-result.json exists,
# and only when no single run ended on an error (for example the usage limit), which scores 0 unjudged.
# Anything else (interrupted, errored) stays in evals/results/ and never becomes a baseline.
errored_runs() {
  node -e 'let n=0; for (const c of require(process.argv[1]).cases) for (const a of Object.values(c.arms)) for (const r of a) if (r.error) n++; console.log(n)' "$out/aggregate-result.json" 2>/dev/null || echo unknown
}
if [ -n "$baseline" ] && { [ "$status" = 0 ] || [ "$status" = 1 ]; } && [ -s "$out/aggregate-result.json" ] && [ "$(errored_runs)" = 0 ]; then
  mkdir -p "$(dirname "$baseline")"
  mv "$out" "$baseline"
  out="$baseline"
fi

echo "Result stored in $out"
exit "$status"
