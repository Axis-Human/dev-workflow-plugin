# Output templates

## Feature spec

```
# Feature: <name>

## Summary
<2–3 sentences: what it does and why it exists>

## Problem Statement
<user/business pain; what happens today without it>

## Target Users
<role, context, volume>

## Goals
- <measurable outcome>

## Out of Scope
- <explicitly excluded item>

## Functional Requirements
### <Functional Area>
- FR-01: <specific, testable requirement>

## Business Rules
- BR-01: <rule with condition and outcome>

## Permissions & Roles
| Role | Can do | Cannot do |
|------|--------|-----------|

## Data Model Notes
<key entities, fields, state transitions>

## Integrations & Dependencies
- <system and how it is used>

## Non-Functional Requirements
- **Performance:** <e.g. API response < 300ms p95>
- **Security:** <e.g. authenticated session, no PII in logs>
- **Accessibility:** <e.g. WCAG 2.2 AA>
- **Availability:** <e.g. works offline with stale cache>

## Edge Cases & Error Handling
- <scenario>: <expected behavior>

## Acceptance Criteria
- [ ] <verifiable criterion>

## Open Questions
- <unresolved item needing a decision before implementation>

## Notes
<context, references, design decisions, matched lessons>
```

Omit sections that do not apply; fill every section kept.

## Ticket handoff

`/create-task --input "<full feature spec markdown>" --type US`, then capture ticket id and URL from its output.

## Planning Complete summary

```markdown
## Planning Complete

**Feature:** <name>
**ClickUp Ticket:** <TICKET_URL, or "not created">
**Ticket ID:** <TICKET_ID, or "n/a">

The feature has been fully documented. Run `/plan-expert --ticket-id <TICKET_ID>` (or `--description "<FEATURE_SPEC>"` if no ticket was created) to break it into an execution plan when you're ready to proceed.
```

## Reuse Summary (lessons check returned reuse)

```markdown
## Discovery stopped — reusing an existing lesson

**Lesson:** [<title>](<url>) (similarity <score>)
**Recommendation:** <the lesson's recommendation>
**Comment on the lesson:** <posted | not posted>

No spec or ticket was created. Re-run discovery if the lesson turns out not to fit.
```
