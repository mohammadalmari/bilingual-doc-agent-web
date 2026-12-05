<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## What this is

The Next.js chat interface for a bilingual (Arabic/English) document agent
that answers questions with citations to the exact document and page. Setup
and every command are in [README.md](README.md). The API is a separate
repository.

## Constraints

- **The browser talks only to this app.** The app's server forwards to the
  API (ADR 5). The API's address and every credential stay on the server:
  never in a client component, never under a `NEXT_PUBLIC_` name.
- **Arabic and English are equal.** Every piece of interface text exists in
  both. The interface language sets the page's direction; text from a
  document or the model takes its direction from itself. Use logical
  properties (`ms-`, `pe-`, `text-start`), never left or right.
- **Every page needs the demo login** except the sign-in page:
  [src/proxy.ts](src/proxy.ts) sends a visitor without a session there. A
  new Route Handler checks the session itself, as
  [src/app/api/questions/route.ts](src/app/api/questions/route.ts) does.
- **What the model and the documents say is untrusted.** Render it as text,
  or through one sanitising Markdown component. Never
  `dangerouslySetInnerHTML`.

## Commands

Use `npm` for everything. Add dependencies with `npm install` (`-D` for
tools), not by editing `package.json`. `.npmrc` refuses versions published
in the last two days: pin an older one rather than lifting the rule.

Before finishing a change, all of these must pass (CI runs the same ones):

```bash
npm run format      # Prettier, writes
npm run lint        # ESLint with fixes, including import order
npm run typecheck   # generates route types, then tsc
npm run build       # proves the app bundles
npm run test        # unit and component tests
npm run test:e2e    # browser tests, against a fresh production build
```

Fix the cause of a failure rather than suppressing it. When a rule must be
disabled, name it on that line and say why.

## Code

- **Read the bundled guide first**, as the block at the top says. The ones
  this app leans on are in `node_modules/next/dist/docs/01-app/02-guides/`:
  `streaming.md`, `backend-for-frontend.md`, `authentication.md`,
  `data-security.md`, `internationalization.md`.
- **Components** from shadcn/ui are added with its CLI
  (`npx shadcn@latest add <name>`) into `src/components/ui/`, never written
  or copied by hand. The one exception is `alert.tsx`, changed for contrast:
  the README's Components section says how. Colours are the tokens in
  [src/app/globals.css](src/app/globals.css).
- **Imports** use `@/` for `src/`. ESLint orders them; see
  [eslint.config.mjs](eslint.config.mjs).
- **The API is called from one place**:
  [src/app/api/questions/route.ts](src/app/api/questions/route.ts), with the
  address from [src/lib/api.ts](src/lib/api.ts). A new call to the API is a
  Route Handler that sends the API only what it needs, never the visitor's
  headers.
- **Interface text** goes in [src/lib/dictionaries.ts](src/lib/dictionaries.ts),
  in both languages, and reaches a client component as a prop.
- **Generated files** are never edited: `.next/`, `next-env.d.ts`.
- **Comments** say why, not what. Keep them short.

## Workflow

A change that alters what a person sees or what the server does goes
through these steps, in this order. The
[implement](.agents/skills/implement/SKILL.md) skill has the detail for
each; read it before starting a ticket.

1. **Understand** the ticket: its criteria, and the cases to test.
2. **Implement** it, after reading the bundled guide for what you touch.
3. **Check**: format, lint, types, build (the commands above).
4. **Run it** and look at it in a browser, in both languages.
5. **Test** it: one test per case, each seen to fail once.
6. **Review**: a code review and a security review, each by a separate
   agent that has not seen your reasoning. Fix what is real.
7. **Document** it, in the same commit.

Tickets, the glossary and the ADRs live in the workspace folder that holds
this repo: `../.scratch/<feature>/issues/`, `../GLOSSARY.md`, `../docs/adr/`.
Use the glossary's terms in names and docs, and say so before contradicting
an ADR.

## Skills

Read the one that applies before writing. They are in
[.agents/skills](.agents/skills).

| Skill           | Read it before                                     |
| --------------- | -------------------------------------------------- |
| `implement`     | Starting a ticket, feature or fix                  |
| `shadcn`        | Adding or composing interface components           |
| `testing`       | Writing or changing tests, or fixing a bug         |
| `documentation` | Writing docs, or adding a page, setting or command |

## Claude Code

- The two reviewers are
  [.claude/agents/code-reviewer.md](.claude/agents/code-reviewer.md) and
  [.claude/agents/security-reviewer.md](.claude/agents/security-reviewer.md).
  Both are read-only.
- Hooks in [.claude/settings.json](.claude/settings.json) format each file
  after an edit, and stop a turn from ending while changed code fails
  format, lint or types. They back step 3 up; they don't replace it, and
  they don't run the build.
- A third hook keeps agents out of `.env` and `.env.*`, through the shell
  as well as the file tools. A change to a real environment file is the
  maintainer's to make.
- `.env.example` is not blocked by this repo, but a person's own Claude
  settings may refuse it. When a read or an edit of it is refused, don't
  work around it: put the exact lines to add in the report, and count the
  criterion that needs them as not met.
