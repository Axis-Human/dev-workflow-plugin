# Scoring and report formats

## Loading

1. Shortlist by title: drop lessons clearly about a different subject (team process, estimation, communication) when the idea is a product feature, and vice versa. When unsure, keep.
2. For each shortlisted lesson read:
   - **Project** and **Category** custom fields (both `drop_down`): use the option's name, never a number. If `value` is an object take `value.name`; if a number it is the option's `orderindex`, resolved with `type_config.options.find((o) => o.orderindex === value)?.name`. No value or no matching option gives `Sin proyecto` / `Sin categoría`.
   - The body, usually *Qué pasó* / *Qué se aprendió* / *Recomendación*. Headings vary (e.g. *Qué aprendimos*, *Qué haríamos distinto*); treat the last as the recommendation.

## Score table

| Score | Meaning |
| --- | --- |
| 0.90 - 1.00 | Same feature or problem; the lesson applies almost directly. |
| 0.81 - 0.89 | Same core mechanism or user need, different context or details. |
| 0.71 - 0.80 | Overlaps in one important aspect (same integration, pattern or risk), different feature. |
| <= 0.70 | Shares only generic words or the category. |

Judge on the user problem solved, the mechanism (polling, feature flags, third-party integration, background jobs), the domain and the risks the lesson names. A matching Category alone caps at 0.60. When the lesson's Project equals the current project add 0.05 (max 1.00). Format is always `0.86`, never `0.9`, `90%` or `9/10`.

## Report (nothing before the heading, nothing after the last match)

```
## Lecciones aprendidas similares

### Alta similitud

- [<lesson title>](https://app.clickup.com/t/<id>) — **<score>** · <Project> · <Category>
  - **Por qué es similar:** <1–2 sentences: what overlaps, what differs>
  - **Recomendación:** <the lesson's recommendation, one line>

### Confianza baja

- [<lesson title>](https://app.clickup.com/t/<id>) — **<score>** · <Project> · <Category>
  - **Por qué podría ser similar:** <1–2 sentences>
  - **Recomendación:** <one line>
```

"Alta similitud" holds only scores above `0.80`; "Confianza baja" above `0.70` up to `0.80`; highest first in each. Omit an empty section; list a lesson once. Links are `https://app.clickup.com/t/<id>` with nothing after the id.

Check: `node "${CLAUDE_PLUGIN_ROOT}/skills/lessons-learned-check/scripts/check-report.mjs" - <<'REPORT'` then the report. `PASS` shows it as checked; `FAIL` means fix every listed difference and check again.

## Reuse comment (exactly these lines)

```
♻️ Lección reusada en un discovery
- **Idea:** <the feature idea, one line>
- **Proyecto:** <current project, or Sin proyecto>
- **Similitud:** **<score>**
- **Fecha:** <today, YYYY-MM-DD>
```

Check with `--comment -` the same way; post with `mcp__plugin_axis-human-ai-toolbox_clickup__clickup_create_task_comment` on the selected lesson's task id.
