# Subtask template

The format every plan follows. All eight sections appear in every subtask, `N/A` when nothing applies. `scripts/check-plan.mjs` reads this file to check a rendered plan, so keep the headings and the Definition of done lines exactly as they are.

```
## Plan: <title>
**Goal:** <one sentence>   **Scope:** <concern areas>   **Subtasks:** <count>

### Subtask N — <imperative title>
#### Context
#### What to implement
#### Where            (file paths, modules, layers)
#### Acceptance criteria   (checkbox list, verifiable without asking)
#### Out of scope
#### Depends on       ("Subtask N — title" or "None")
#### Technical notes  (edge cases, gotchas, prior art)
#### Definition of done
- [ ] Implementation satisfies all acceptance criteria above
- [ ] Relevant unit or integration tests written and passing
- [ ] No new lint, type, or build errors introduced
- [ ] Code reviewed and approved by at least one teammate
- [ ] Any new public API or behavior is documented
```
