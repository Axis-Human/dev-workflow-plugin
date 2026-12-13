# Discovery and extraction

Read this when scanning a project for design information: where tokens, styles, libraries, fonts and icons usually live, and what to extract from each.

## Step 2 — File discovery

Use Glob and Grep to locate all design-relevant files. Search broadly; do not skip files just because they look unfamiliar.

### 2a — Config and token files

Search for these patterns:

```
tailwind.config.ts
tailwind.config.js
tailwind.config.mjs
theme.ts  /  theme.js  /  theme.mjs
tokens.ts  /  tokens.js  /  design-tokens.*
colors.ts  /  colors.js
typography.ts  /  typography.js
spacing.ts  /  spacing.js
styles/theme.*
src/theme.*
lib/theme.*
*.tokens.json
tokens.json
style-dictionary.config.*
```

For PHP projects, the tokens are usually not in a config file at all:

```
resources/css/app.css
public/css/*.css
resources/views/components/**/*.blade.php
tailwind.config.*          (often present but unused — verify against the views)
config/*.php               (rarely, brand values in app config)
```

In Laravel the common case is **plain CSS with hardcoded values and no token layer**.
Do not report "no design system found" and stop: the system exists implicitly in the
stylesheet. Extract the values that repeat and report them as the de-facto palette,
noting that they are not centralized.

### 2b — Global stylesheets

Search for global CSS entry points:

```
globals.css  /  global.css
index.css  /  main.css  /  app.css
styles/globals.*  /  styles/index.*  /  styles/variables.*
assets/styles/**
```

PHP / Laravel:

```
resources/css/app.css
public/css/**
resources/views/layouts/*.blade.php    (inline <style>, CDN font links)
```

Read the files found — look for CSS custom properties (`--variable-name`), `@layer`, `@theme`, and `@font-face` declarations.

### 2c — Component library configuration

Grep dependency files (`package.json`, `Gemfile`, `pubspec.yaml`, `requirements.txt`, `pyproject.toml`, or equivalent) for UI component libraries. Cast a wide net — do not limit to any single framework:

**React ecosystem**
```
shadcn-ui / @shadcn/ui  •  @mui/material / @mui/joy  •  @chakra-ui/react
@radix-ui/*  •  @headlessui/react  •  @mantine/core  •  antd  •  react-aria-components
```

**Vue ecosystem**
```
vuetify  •  primevue  •  @nuxt/ui  •  quasar  •  naive-ui  •  element-plus  •  vant
```

**Svelte ecosystem**
```
@skeletonlabs/skeleton  •  shadcn-svelte  •  bits-ui
```

**Angular ecosystem**
```
@angular/material  •  primeng  •  ng-zorro-antd  •  @taiga-ui/core
```

**Framework-agnostic / web components**
```
daisyui  •  bootstrap  •  bulma  •  @shoelace-style/shoelace  •  flowbite
```

Also check for:
- `components.json` at the project root (shadcn/ui config)
- A dedicated components or UI directory: `src/components/ui/`, `src/lib/components/`, `app/components/`, `lib/ui/`
- `theme/` or `design-system/` directories

### 2d — Font and icon configuration

Look for fonts via any of these mechanisms (framework-agnostic):
- `@fontsource/*` packages in dependency files
- `<link rel="stylesheet" href="...fonts.googleapis.com...">` or `<link rel="preconnect" ...>` in any HTML template (`index.html`, `app.html`, `_document.*`, layout files)
- `@font-face` declarations in CSS/SCSS files
- Framework-specific helpers: `next/font`, `nuxt-fonts`, `astro:assets` font imports — check layout/entry files for the framework detected in AGENTS.md

Look for icon libraries in dependency files (any framework):
```
lucide  •  lucide-react  •  lucide-vue-next  •  lucide-svelte
@heroicons/*  •  @tabler/icons-*  •  phosphor-*
react-icons  •  vue3-icons  •  unplugin-icons
@iconify/*  •  @fortawesome/*  •  material-icons
```

### 2e — Storybook and documentation

Check for:
- `.storybook/` directory and its `main.*` / `preview.*` files
- `docs/design/`, `docs/ui/`, `docs/components/` directories
- Any `DESIGN*.md`, `STYLE*.md`, or `UI*.md` files already present

---

## Step 3 — Deep read and extraction

Read every file found in Step 2. Extract the following information precisely — use actual values from the code, never guess.

### 3a — Color system

From `tailwind.config.*`, CSS variables, or theme files, extract:

- **Brand / primary colors** — name and hex/hsl/rgb value
- **Neutral / gray scale** — all shades if defined
- **Semantic colors** — success, warning, error, info
- **Background and surface colors** — page background, card/panel surface, muted/subtle backgrounds
- **Text colors** — primary text, secondary/muted text, disabled, on-primary
- **Border colors**
- **Dark mode variants** — if the project supports dark mode, show the dark-mode counterparts

If colors are defined as CSS variables (`--primary: 222 47% 11%`), record both the variable name and its resolved value. If they reference a Tailwind palette (e.g., `colors.blue[600]`), resolve and record the hex.

### 3b — Typography

Extract:

- **Font families** — primary (body), heading/display, monospace (code). Include the CSS variable or Tailwind key used.
- **Font sizes** — the full scale if defined in Tailwind or a theme file (xs, sm, base, lg, xl, 2xl, …). Include px/rem values.
- **Font weights** — which weights are used (regular, medium, semibold, bold)
- **Line heights** — if customized from defaults
- **Letter spacing** — if customized

### 3c — Spacing and layout

Extract:

- **Spacing scale** — if customized in Tailwind or a theme (list key → value pairs)
- **Container / max-width** — the main content container width(s)
- **Breakpoints** — all responsive breakpoints (sm, md, lg, xl, 2xl or custom names) with their pixel values

### 3d — Visual style tokens

Extract:

- **Border radius** — all defined values (none, sm, md, lg, xl, full, etc.) and which one is used most (the "default" rounding)
- **Box shadows / elevation** — defined shadow tokens
- **Transitions / animations** — any custom `transitionTimingFunction`, `transitionDuration`, or keyframe animations defined in the config

### 3e — Design system and component library

Based on what was found in Step 2c, read the relevant config and entry files. Apply the matching instructions below; if multiple libraries are present, cover each one.

**shadcn/ui**
- Read `components.json`: note `style` (default vs new-york), `baseColor`, `cssVariables` flag
- List all components found in the UI components directory (names only)
- Note whether theming is CSS-variable-based or direct utility-class-based

**MUI (React) / Angular Material / Vuetify / PrimeVue / similar token-driven library**
- Find the theme/provider setup file (e.g., `createTheme`, `definePreset`, `vuetify.config.*`, `angular.json` theme entry)
- Extract: primary and accent palette, typography config, border radius / shape config
- Note the library version

**Tailwind plugin libraries (daisyUI, Flowbite, etc.)**
- Read `tailwind.config.*` for the plugin entry and any theme overrides it introduces
- List configured themes (e.g., daisyUI themes array)

**CSS framework without JS (Bootstrap, Bulma, etc.)**
- Identify how the library is imported (CDN link, npm import, SCSS entry)
- Note any variable overrides (e.g., `_variables.scss` customizing Bootstrap tokens)

**Shoelace / web components**
- Note the base URL or npm package, and where CSS custom property overrides are defined

**Custom or no library**
- Describe where shared UI components live, how they are structured, and what primitives exist

### 3f — Dark mode strategy

Determine how dark mode is implemented:

- **Tailwind `darkMode: 'class'`** — dark mode toggled via a class on `<html>` or `<body>` (note the class name, often `dark`)
- **Tailwind `darkMode: 'media'`** — follows OS preference via `prefers-color-scheme`
- **CSS variables swap** — light/dark values swapped via `:root` vs `.dark` selectors
- **No dark mode** — only one theme

### 3g — Component patterns

Scan for the main components directory (`src/components/`, `components/`, `app/components/`, `lib/components/`, or equivalent detected from the framework). Use Glob to list what exists and Grep to spot patterns — do not read every file.

Identify:
- **Directory structure** — flat vs feature-grouped vs atomic (atoms/molecules/organisms)
- **Naming conventions** — casing of filenames and directories, use of index files / barrel exports, co-located style files
- **Component format** — Single-File Components (`.vue`, `.svelte`), class-based (Angular), function-based (React/Solid/Preact), template + TS (Angular), plain HTML + JS, etc.
- **Variant system** — how component variants are expressed: utility classes toggled via a helper (`cva`, `clsx`, `cx`, `twMerge`), props mapped to CSS classes, SCSS mixins, CSS custom properties, or a JS object map
- **Typical component anatomy** — read 2–3 representative leaf components (Button, Input, Card or equivalent) and describe in prose how they are written: where props/types are declared, how styles are applied, how variants or states are handled. Quote the actual file format — do not assume a specific framework pattern.

---

