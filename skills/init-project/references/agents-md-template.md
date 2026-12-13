# AGENTS.md template

Read this when writing AGENTS.md.

```markdown
# Project Context

## Project Type
<!-- e.g., fullstack web-app, monorepo -->

## Stack

### Language & Runtime
<!-- e.g., TypeScript 5.4, Node.js 20 -->

### Framework
<!-- e.g., Next.js 14 (App Router) -->

### Styling
<!-- e.g., Tailwind CSS 3.4, shadcn/ui -->

### Database & ORM
<!-- e.g., PostgreSQL via Prisma 5.x -->

### Testing
<!-- e.g., Vitest, Playwright for E2E -->

### Build & Tooling
<!-- e.g., Vite, Turborepo, pnpm workspaces -->

### Deployment
<!-- e.g., Vercel (frontend), Docker (API) -->

## Project Structure
<!-- Brief description of top-level directories and their purpose -->

## Environment Variables
<!-- List .env keys (no values) and what they're for if inferable -->

## Development Commands
<!-- Where the commands actually live depends on the stack:
     - Node: package.json "scripts"
     - PHP/Laravel: composer.json "scripts" AND the artisan console
       (php artisan serve / test / migrate / migrate --seed / tinker)
     - Python: pyproject.toml, Makefile, or the README
     - Docker: docker compose up, docker compose run --rm <svc> <cmd>
     List the commands that genuinely work in THIS project. If the project ships a
     Dockerfile or compose file, lead with the containerized form — it is the one
     that works without a local runtime. -->
```
