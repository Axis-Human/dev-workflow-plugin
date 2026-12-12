#!/usr/bin/env bash
# Runs the benchmark suite against this checkout of the plugin.
#
# A full run is stored in the repository under evals/baselines/v<plugin version>/,
# so every result stays tied to the plugin version it measured.
# A partial run (--case, --tag or --runs) is a pilot: it goes to the git-ignored
# evals/results/ so it never replaces a baseline.
#
# Usage: evals/run.sh [extra claude plugin eval flags]
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
version="$(node -p "require(process.argv[1]).version" "$root/.claude-plugin/plugin.json")"
commit="$(git -C "$root" rev-parse HEAD)"
dirty="$(git -C "$root" status --porcelain -- . ':!evals/results' ':!evals/baselines' | wc -l | tr -d ' ')"

partial=false
for arg in "$@"; do
  case "$arg" in --case|--case=*|--tag|--tag=*|--runs|--runs=*) partial=true ;; esac
done

if $partial; then
  out="$root/evals/results/pilot-v$version-$(date -u +%Y%m%dT%H%M%SZ)"
else
  out="$root/evals/baselines/v$version"
  if [ "$dirty" != "0" ]; then
    echo "The checkout has uncommitted changes: commit them first, so the baseline matches a commit." >&2
    exit 1
  fi
  if [ -e "$out" ]; then
    echo "A baseline for v$version already exists at $out. Bump the plugin version, or delete that folder to replace it." >&2
    exit 1
  fi
fi
mkdir -p "$out"

started="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
status=0
claude plugin eval "$root" \
  --ablation with-without \
  --scaffold \
  --allow-tools Bash Write Edit "mcp__*" \
  --judge-model sonnet \
  --no-publish \
  --output-dir "$out" \
  --report "$out/report.html" \
  "$@" || status=$?

# Exit 1 only means a case scored below the threshold; the result is still valid.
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

echo "Result stored in $out"
exit "$status"
