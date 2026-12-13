# Gallery plan (stacks without Storybook support)

Read this when the components are Blade, Livewire, Filament, Twig, ERB or Django templates.

## B3-alt — Produce the gallery plan *(stacks without Storybook support)*

Replaces B3's phases 1–3. Phases 4 and 5 (improve Markdown docs, continuous
improvement) apply unchanged.

**Phase 1 — A route that renders the catalog**

Plan one route, reachable only outside production, that lists every component and
renders each one with sample props. In Laravel:

- `routes/web.php`: a `/design-system` route guarded by `App::environment('local')`
- A controller that discovers the components by globbing
  `resources/views/components/**/*.blade.php`
- One view per component rendering its variants side by side with the props that
  exercise each state

Name the real files of **this** project; do not emit a generic scaffold.

**Phase 2 — One sample-data file per component**

Each component needs the props that show its states — default, loading, error,
empty, long text. Plan where those fixtures live (a PHP array per component, or a
single seeder) so the gallery and the tests can share them.

**Phase 3 — Accessibility and visual checks on the gallery**

The gallery is a real page, so it can be audited and tested like one: `/a11y-auditor`
against the route, and Playwright screenshots per component if the project has E2E
set up. This is the equivalent of Storybook's a11y and visual-regression addons,
and it is why the gallery is worth building rather than documenting in Markdown
alone.

---
