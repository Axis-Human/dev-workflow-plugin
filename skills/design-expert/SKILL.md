---
name: design-expert
description: Use when starting UI work on an unfamiliar codebase, or when DESIGN.md is missing or stale. Scans the project for design information (theme, brand colors, typography, spacing, design system, component patterns, dark mode) and writes DESIGN.md to guide future UI/UX work.
allowed-tools: Glob Read Grep Write AskUserQuestion Bash
effort: medium
---

# design-expert

## Goal

Produce a `DESIGN.md` at the project root that records the design decisions already baked into this codebase (colors, typography, spacing, visual tokens, component library, dark mode, component patterns), so any later UI code looks and feels native to the project.

## Why this way

An agent that writes UI without this context invents values: raw hex colors, off-scale spacing, a second icon set. Reading the real config and styles and recording actual values is what makes the file trustworthy. A file written from guesses is worse than none, because later work will follow it.

Stacks differ a lot. Tailwind and CSS-variable projects keep tokens in config; Laravel/Blade projects often have plain CSS with hardcoded values and no token layer. In that case the system still exists implicitly: extract the values that repeat and report them as the de-facto palette, noting they are not centralized, instead of reporting "no design system found".

## Done when

- `DESIGN.md` exists at the project root with every section of the template populated from values read in the code. A section the project genuinely lacks says "Not configured".
- Colors are normalized (lowercase hex) before grouping, and duplicates and near-duplicates (`#2e587f` vs `#2d5880`) are reported explicitly.
- The content passed `check-design-md.mjs` before `DESIGN.md` was written (sections, tables, lowercase hex, no placeholders); every difference it listed was fixed.
- If `DESIGN.md` already existed, it was compared with a fresh scan: stale values replaced, gaps filled, hand-written context kept, and the changelog reported.
- The final message names the detected styling approach, component library and tokens documented, the sections left "Not configured", and any ambiguity (for example colors defined in both a config and a CSS file).

## How to approach it

1. Read `AGENTS.md` (the `Stack` section) and any existing `DESIGN.md`. Neither is required; without `AGENTS.md`, detect the styling approach from config files and suggest `/init-project` in the report.
2. Run the full scan even when `DESIGN.md` exists. The existing file is for comparison afterwards, not a shortcut.
3. Find design-relevant files (token and theme configs, global stylesheets, component library config, fonts, icons, Storybook), then read them and extract exact values. See the discovery reference.
4. Write or update `DESIGN.md` using the template structure. Keep prose tight; the reader is an AI agent.

## Limits

- Use values found in the code only. A guessed token is a defect that later work will copy.
- Do not drop hand-written sections of an existing `DESIGN.md` that the scan cannot derive; integrate them. Deleting someone's context loses information the scan cannot recover.
- Write only `DESIGN.md`. UI code changes belong to implementation work, not documentation.

## Resources

- `references/discovery-and-extraction.md`: read when scanning; file patterns per stack and what to extract (colors, typography, spacing, visual tokens, library config, dark mode, component patterns).
- `references/design-md-template.md`: read when writing; the DESIGN.md structure to fill and the changelog format for updates.
- `scripts/check-design-md.mjs` (tests in `scripts/check-design-md.test.mjs`): checks the structure of the DESIGN.md against the template, run as `node "${CLAUDE_PLUGIN_ROOT}/skills/design-expert/scripts/check-design-md.mjs" --template "${CLAUDE_PLUGIN_ROOT}/skills/design-expert/references/design-md-template.md" - <<'DOC' ... DOC`; it prints `PASS` or one line per difference.
