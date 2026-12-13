---
name: design-system-docs
description: Use when you need to audit or plan the documentation of a project's design system or component library. Detects whether docs live in Markdown or Storybook; audits Storybook when present, otherwise plans the tool that fits the stack (Storybook, or an app-served component gallery for stacks such as Blade).
allowed-tools: Glob Read Grep Bash
effort: medium
---

# design-system-docs

## Goal

Find all design system documentation in the project, evaluate its quality, and deliver a prioritized, actionable result: an audit with improvements when Storybook already exists, or a step-by-step plan for the documentation tool that fits the stack when it does not.

## Why this way

Storybook does not render every component model. In PHP/Laravel the component layer is `resources/views/components/**/*.blade.php` (plus Livewire or Filament), and Storybook has nothing to mount there. Recommending it is wasted work, so the tool is chosen from the stack before any plan is written. For those stacks the realistic options are a gallery route served by the app itself, or Markdown beside the components.

`AGENTS.md` and `DESIGN.md` already hold the stack, styling and tokens; reading them makes the audit accurate and the install commands correct.

## Done when

- The documentation type was detected (Storybook signals: `.storybook/`, `@storybook/*` dependency, `*.stories.*` or `*.story.*` files; Markdown signals: `DESIGN.md`, `STYLE.md`, `UI.md`, docs folders, component READMEs).
- With Storybook: the audit report covers configuration, coverage gaps, story quality and MDX pages, with issues ordered by impact. Markdown docs found alongside are noted as context.
- Without Storybook: the plan names the chosen tool and why, lists concrete steps (no vague advice), uses the detected package manager, and names real files and components of this project.
- The closing summary gives documentation quality per area (good / partial / missing), the phase to tackle first, and recommends `/design-expert` when `DESIGN.md` is missing or `/init-project` when `AGENTS.md` is missing.

## How to approach it

1. Read `AGENTS.md` and `DESIGN.md` if present; note in the report which were missing.
2. Detect Storybook and Markdown docs.
3. Storybook present: run the audit in `references/storybook-audit.md`.
4. Storybook absent: choose the tool by component model.

| Component model | Plan |
|---|---|
| React, Vue, Svelte, Angular, Web Components, plain HTML/CSS | Storybook (`references/documentation-plan.md`) |
| Blade, Livewire, Filament, Twig, ERB, Django templates | App-served gallery (`references/gallery-plan.md`) |
| Inertia (React/Vue pages inside Laravel) | Storybook; the components are React/Vue |

For a mixed stack, plan for the layer that holds the components being documented and say which layer you chose.

## Limits

- Do not produce a Storybook plan for a stack Storybook does not support: `storybook init` has no type for Blade and the stories would have nothing to mount.
- Do not change project files; this skill audits and plans. Implementation is a separate task, and a plan the developer has not seen should not alter their repo.

## Resources

- `references/storybook-audit.md`: read when Storybook is present; config, coverage and story-quality checklists and the report format.
- `references/documentation-plan.md`: read when planning Storybook from scratch; assessing existing docs, package manager detection, and the plan template.
- `references/gallery-plan.md`: read when the stack has server-rendered components; the gallery plan.
