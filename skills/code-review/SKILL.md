---
name: code-review
description: Use when a branch's changes are finished and need a quality and security review before the PR is opened, or when the user asks for a review of local changes. Covers spec compliance, stack alignment, OWASP-style security, performance and SOLID structure on the files changed against a base branch.
argument-hint: [--base-branch <branch>]
allowed-tools: Read Grep Glob Bash AskUserQuestion
effort: high
---

# code-review

## Goal

Give the author an honest verdict on the finished change (spec match, correctness, security, structure) with findings ranked by severity, so blocking problems are fixed before the client sees the PR.

## Why this way

- The review runs once, on the finished work, against the whole diff. Reviewing each stage separately costs time and misses interactions between stages.
- Only files changed against the base branch are in scope; reviewing untouched code produces noise the author cannot act on.
- Speed earns nothing here. Persistence in resolving issues to a high standard produces better outcomes than fast completion.
- Severity decides what blocks: security or data-integrity risks stop the PR, style observations do not.

## Scope

Find the base branch: use `--base-branch` if given; otherwise list the local branches and ask the user (offer `main` plus up to three detected branches, "Other" for free input; if only the default exists, use it). Then read the files from `git diff <BASE_BRANCH>...HEAD --name-only` in full. An empty diff means there is nothing to review: say so and stop. `AGENTS.md` gives the stack-aware checks; if it is missing, suggest running init-project.

## What to check

**Spec and logic**
- The code does what the requirements say, no more and no less.
- Edge cases handled: empty states, null/undefined, error paths.
- No debug leftovers: `console.log`, commented-out code, TODOs without a ticket.

**Types and validation**
- No unconstrained `any`/`unknown` casts without a reason.
- External input (API responses, forms, env vars) is validated at the boundary.
- Types come from one source of truth.

**Stack alignment** (framework patterns, styling approach, data-access layer as declared in `AGENTS.md`). For PHP/Laravel, the agency default:
- Business rules live in services or actions, not controllers or Blade templates.
- Eloquent: no N+1 (`with()` for relations used in loops; `whereHas` rather than filtering a loaded collection).
- Money is stored as integer minor units, formatted in one place.
- Validation uses `validate()` or a FormRequest; mass assignment is guarded with `$fillable` matching what the form sends.
- Migrations are additive and reversible (`down()` undoes `up()`).
- Blade `{!! !!}` needs a reason; user input inside one is an XSS finding.
- `env()` is called only from `config/*.php`, otherwise it returns null once config is cached.

**Verification**
- Existing tests pass; new behavior has unit or integration coverage; there is observable evidence the change works.
- The project's lint and type-check commands pass.

**Security** (checked on every changed file; severity in brackets)
- [critical] SQL injection from raw string interpolation in queries.
- [critical] Hardcoded secrets: keys, passwords, tokens, connection strings.
- [critical] Endpoint reachable without authentication that should be protected.
- [critical] Untrusted input passed to deserializers without validation.
- [critical] IDOR: resource accessed with no ownership or permission check.
- [critical] Mass assignment: entity bound straight from user input without explicit field mapping.
- [high] Missing input validation on public endpoints.
- [high] Sensitive data (PII, tokens, passwords) in logs or error messages.
- [high] CORS wildcard origin on sensitive endpoints.
- [high] External calls without timeout or error handling.
- [high] Unhandled errors that expose stack traces to clients.
- [warning] Outdated dependencies with known issues.

**Performance**: N+1 queries, unnecessary queries, API calls or computations.

**Accessibility**: when UI files changed, run the a11y-auditor skill on them. WCAG A and AA violations are high severity; AAA are warnings.

**Structure** (SOLID, KISS, DRY, YAGNI)
- Single responsibility: each function or class has one reason to change; no god objects mixing UI, state and I/O; no deep nesting; no side effects in functions presented as pure. Fix by splitting into small testable units.
- Open/closed and Liskov: new behavior comes by extension; no growing `if/else` or `switch` chains per type; subclasses honor their parent's contract.
- Interface segregation and dependency inversion: narrow interfaces, no hardcoded concrete instantiation in constructors, third-party SDKs wrapped behind an abstraction owned by the project.
- Pragmatism: no duplicated logic, simplest solution that meets the requirement, intent-revealing names, named constants instead of magic numbers; prefer duplication over an abstraction that adds net complexity.
- Dependency impact: for any signature change, every importer is updated in the same change.
- Dead exports, unreachable code and circular dependencies are flagged; files sit where the project structure says.

## Severity and report

Critical and high findings block the PR; warnings are noted in the PR description; info is observation only. Report them all (do not stop at the first), deduplicated:

```
## Code Review Results
### Errors (blocking: critical/high)   - <issue, file:line, remediation>
### Warnings                           - <issue, file:line, remediation>
### Passed                             - <what was verified>
### Recommendation
Approve / Request Changes - <one-line rationale>
```

When the author asked for a review directly, ask whether to apply the fixes before editing. When another skill calls this review as part of delivery, that skill's author fixes the blocking items and the review checks the blockers again, not the whole diff.

## Done when

- Every changed file was read and checked against the sections above.
- The report exists with a recommendation, and every blocking finding names file, line and remediation.
- Lint and type-check results are stated.

## Limits

- Never edit code as part of the review itself: fixes come after the report, with the author's go-ahead, so the review stays independent of the change.
- Never review files outside the diff: findings there are not this change's responsibility.
- Never approve with an open critical or high finding: those risk the client's data or users.

## Resources

- Skills: a11y-auditor (UI changes), init-project (creates `AGENTS.md`), unslop (last edit after the review), create-draft-pr (opens the PR after that), report-problem (when git or the base branch cannot be resolved).
