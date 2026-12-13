# Stack inference

Inspect files at `[repo.path]` to classify the stack. Check in this order
(first match wins):

| Marker files | Stack |
|-------------|-------|
| `composer.json` **and** `artisan` | Laravel / PHP |
| `package.json` **and** `angular.json` | Angular / TypeScript |
| `package.json` **and** `next.config.js` (or `.ts`/`.mjs`) | Next.js / React |
| `package.json` (without `angular.json`/`next.config.*`) | Node / Express / NestJS |
| `manage.py` | Django / Python |
| `Gemfile` | Rails / Ruby |
| `go.mod` | Go |
| *(none of the above)* | Unknown |

Store the result as `repo.stack`.

# Categories by project type

| Project type | Suggested categories |
|-------------|---------------------|
| SaaS / web app | `architecture/`, `modules/`, `entities/`, `flows/`, `integrations/`, `configuration/` |
| API / backend | `architecture/`, `endpoints/`, `models/`, `integrations/`, `configuration/` |
| Mobile app | `architecture/`, `screens/`, `entities/`, `flows/`, `integrations/` |
| Notes / knowledge | Infer from vault name (courses → `concepts/`, `techniques/`, `resources/`; company → `processes/`, `team/`, `projects/`) |

### Domain area tags

Derive 8-12 business tags based on `VAULT_NAME` and `PROJECT_TYPE`.
Think about the core entities and processes of the project. Examples:

- E-commerce → `products`, `orders`, `payments`, `users`, `inventory`, `shipping`
- EdTech → `courses`, `students`, `instructors`, `payments`, `certificates`, `content`
- Fintech → `transactions`, `accounts`, `users`, `compliance`, `notifications`, `reports`
- Generic SaaS → infer from the project name
