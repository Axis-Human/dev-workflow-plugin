# Interview topics

Ask only what the seed and earlier answers leave unclear; skip irrelevant categories.

## Phase 1: rapid clarification (3-5 questions, one AskUserQuestion call)

- Problem vs solution: if the idea is solution-first, ask what problem it solves.
- Scope boundaries: what is explicitly out of scope.
- Target users: role, persona, technical level, volume.
- Context: extends an existing feature or net new; what it touches.
- Priority driver: why now, which business or user pain.

## Phase 2: functional deep dive (4-7 questions)

- User interactions: actions (create, read, update, delete, trigger, configure), entry points, what the user sees when unavailable, loading or errored.
- Data and state: what is created, read or modified; source of truth; states (draft, active, archived, pending).
- Business rules: validations, conditions that lock, hide or disable, thresholds, limits, quotas.
- Permissions and roles: who can and cannot access; role-restricted actions.
- Integrations: external APIs, email, webhooks, third parties; sync with other parts of the product.

## Phase 3: edge cases and constraints (3-5 questions)

- Edge cases: empty states (no data, first-time user, zero results), limits (max load, concurrency, bulk), dependency failures (third-party down, network error, timeout), conflicts with existing features and how they resolve.
- Non-functional: performance (response time, throughput, availability), security and compliance (auth, encryption, data residency, GDPR), offline or degraded network, accessibility (screen reader, keyboard, WCAG level).
- Delivery and rollout: feature flag or gradual rollout, dependencies on other teams, migrations or releases, definition of done beyond "it works" (monitored, documented, analytics).
