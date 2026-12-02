# Bilingual Doc Agent — Web

A regulator holds thousands of Arabic and English PDFs and spreadsheets
(regulations, annual reports, circulars), and staff lose hours hunting for
answers in them. This agent lets them ask in Arabic or English and answers in
the same language, with citations to the exact document and page. It runs on
the customer's own infrastructure, including fully offline with a local model,
because the data can't leave the country.

This repository is the Next.js chat UI (Arabic/English, RTL, clickable
citations that open the PDF at the cited page). The FastAPI service, LangGraph
agent, ingestion and evals live in the `bilingual-doc-agent-api` repository.

> Demo video / GIF: _coming in week 6_

## Getting started

Prerequisites: Node.js 20+ and npm. The API should be running locally (see the
API repository; it serves on http://127.0.0.1:8000).

```bash
npm install
npm run dev
```

Open http://localhost:3000. Pages live in `src/app/` and reload on save.

## Commands

| Command                | What it does                                              |
| ---------------------- | --------------------------------------------------------- |
| `npm run dev`          | Start the dev server (Turbopack) on http://localhost:3000 |
| `npm run build`        | Production build                                          |
| `npm run start`        | Serve the production build (run `npm run build` first)    |
| `npm run lint`         | Run ESLint and auto-fix issues, including import order    |
| `npm run lint:check`   | Run ESLint without fixing (for CI)                        |
| `npm run format`       | Format all files with Prettier                            |
| `npm run format:check` | Check formatting without writing (for CI)                 |
| `npm run typecheck`    | Generate route types, then type check with `tsc --noEmit` |

## Development

### Tooling

- [Next.js](https://nextjs.org) 16 (App Router, Turbopack, `cacheComponents`)
- [Tailwind CSS](https://tailwindcss.com) 4 and [shadcn/ui](https://ui.shadcn.com)
- TypeScript, ESLint 9 (flat config in `eslint.config.mjs`)

This Next.js version has breaking changes compared with older releases. Check
the bundled docs in `node_modules/next/dist/docs/` before relying on older
APIs or conventions.

Lint rules (import order, base-path guard) are documented in `eslint.config.mjs`; most issues auto-fix with `npm run lint`.

### Checks

Before committing, run `npm run format:check`, `npm run lint:check`,
`npm run typecheck` and `npm run build`. CI (`.github/workflows/ci.yml`) runs
the same checks on every push to `main` and every pull request.
