---
name: a11y-auditor
description: Use when you need to audit code, components or screenshots for accessibility barriers against WCAG 2.2 (A, AA, AAA), before shipping UI or when asked for an accessibility review. Detects Web (HTML, React, Next.js, Laravel/Blade, Livewire, Twig, ERB, Django templates) or Mobile (React Native, Expo, Swift, Kotlin) and runs only the relevant checks.
argument-hint: [--level <A|AA|AAA>]
allowed-tools: Read Grep Glob Bash Write AskUserQuestion
effort: high
---

# a11y-auditor

## Goal

Identify accessibility barriers in the code, components or screenshots in scope and report them as actionable findings, each tied to a WCAG 2.2 criterion, a location and a fix.

## Why this way

Web and mobile have different failure modes, so only the checklist for the detected environment runs; the other is noise. `AGENTS.md` is the source of truth for the stack because inferring it from file extensions or imports risks auditing the wrong platform and producing an inaccurate report. Server-rendered templates count as Web: the audit is on the HTML that reaches the page, and they have recurring failures (hardcoded titles, clickable `div`s, labels paired by proximity) that component-based stacks do not.

AA is the default level because it is the usual legal and compliance baseline.

## Done when

- The conformance level was resolved from `--level` (`A`, `AA` or `AAA`; default `AA`). An invalid value was reported back with the list of valid ones.
- The environment was classified as Web or Mobile from the `## Stack` section of `AGENTS.md`. If that section names only a language, the classification came from what the project renders (Blade, Twig, ERB, templates, JSX/TSX) and the report says which signal was used. Dual targets such as Expo Web are classified Web and noted.
- Only the matching checklist was applied, up to the resolved level.
- The report lists violations (WCAG criterion, level, issue, location, fix), warnings that need manual verification, what passed, a summary and next steps. Violations are ordered by impact: screen reader blockers, then keyboard, then visual/contrast, then AAA enhancements.
- The report passed `check-a11y-report.mjs` before it was shown (sections, WCAG 2.2 ids and levels, summary counts matching the rows); every difference it listed was fixed.
- If the project has automated tooling (`axe-core`, `eslint-plugin-jsx-a11y`, `@testing-library/jest-dom`), the report notes which violations it would catch automatically and which need manual testing.
- The user was asked whether to export the report. On yes, it was written, exactly as shown, to `docs/a11y-audit-report.md` or a custom path (created if needed), and the resolved path was confirmed.

## Limits

- If `AGENTS.md` does not exist, stop and tell the user to run `/init-project` first, then re-run this skill. Guessing the stack would produce an inaccurate audit.
- Do not modify audited source files; findings and fixes go in the report. Applying fixes is a separate, reviewable change.
- Do not execute the checklist of the other environment; it wastes effort and pollutes the report.

## Resources

- `references/web-checklist.md`: read for Web audits; criteria by WCAG principle plus the server-rendered template failures.
- `references/mobile-checklist.md`: read for Mobile audits; React Native/Expo, Swift and Kotlin checks.
- `references/report-format.md`: read when writing the report.
- `scripts/check-a11y-report.mjs` (tests in `scripts/check-a11y-report.test.mjs`): checks the format of the report against the template, run as `node "${CLAUDE_PLUGIN_ROOT}/skills/a11y-auditor/scripts/check-a11y-report.mjs" --template "${CLAUDE_PLUGIN_ROOT}/skills/a11y-auditor/references/report-format.md" - <<'DOC' ... DOC`; it prints `PASS` or one line per difference.
