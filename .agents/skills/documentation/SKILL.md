---
name: documentation
description: How this repo is documented - what goes in the README, .env.example, AGENTS.md and comments, and how each README section is written. Use when writing or updating documentation, when a change adds a page, a route, a setting, a command or a rule, or when reviewing whether docs still match the code.
---

# Documentation

The README is this repo's documentation. It describes the app as it is and
records why it is that way. What the code does is in the code; a section
earns its place by recording the reason, the rule, or the mistake that led
to it.

## Where things go

| What                                                                      | Where                                                    |
| ------------------------------------------------------------------------- | -------------------------------------------------------- |
| What the app is, installing, running                                      | `README.md`: the opening and "Getting started"           |
| Every command                                                             | `README.md`: the "Commands" table                        |
| Where the code is                                                         | `README.md`: "Layout", a tree with one line per folder   |
| How one area works and why (the stream, direction, signing in, citations) | `README.md`: a section per area, after "Layout"          |
| Tooling, checks, tests, accessibility, components, dependencies           | `README.md`: "Development", a sub-section each           |
| Every environment variable, with a comment and no real value              | `.env.example`                                           |
| A rule whoever writes code here must follow                               | `AGENTS.md`, one bullet that names the file embodying it |
| Why a line is the way it is                                               | A short comment beside it                                |
| The stream contract and the API's routes                                  | The API repo. Link to it; don't copy it here             |
| A domain term                                                             | `GLOSSARY.md` in the workspace folder, not here          |
| A decision that is hard to reverse                                        | An ADR in the workspace folder; cite it here as "ADR 5"  |

An area that needs more than a screen of README gets `docs/<area>.md`, and
the README keeps a paragraph and a link. Don't start a `docs/` folder
before that.

`.gitignore` ignores every `.env*` file. The first change that adds
`.env.example` also adds `!.env.example` there, or the file is never
committed.

## Keeping it true

Docs change in the same commit as the code they describe. For each change,
go down this list:

- A new folder under `src/` gets its line in "Layout".
- A new area of behaviour gets its section. A change to an area: reread its
  section and correct it.
- A new or changed script in `package.json` gets its row in "Commands", and
  in `AGENTS.md` if an agent must run it.
- A new environment variable gets its entry in `.env.example`, and a
  mention in "Getting started" if the app won't run without it.
- A new rule for whoever writes code (where a kind of file goes, what must
  never be done) gets one bullet in `AGENTS.md`.
- A changed behaviour: search the README for the old one and correct every
  place.
- A new page: it goes in `e2e/pages.ts`, and "Layout" if it brings a new
  folder.

A change that touches none of these needs no docs change. Say so rather
than writing a paragraph for the sake of one.

## How an area's section is written

The heading is what a reader would look for: "The stream", "Language and
direction", "Signing in", "Citations and the panel".

1. Two or three sentences on what happens, in the order a person meets it.
2. Bullets for the parts, each naming its file in backticks.
3. For every rule, the reason. For every decision, what was rejected.

In the style of:

```markdown
### Language and direction

The person chooses the interface language; it is in the address (`/ar`,
`/en`) and sets the page's direction. An answer's direction is its own: an
English answer in the Arabic interface still reads left to right.

- Each message takes its direction from its text (`src/lib/direction.ts`),
  never from the interface language. The first version used the interface
  language, and every English answer in the Arabic interface had its full
  stop on the wrong side.
- Citation chips and numbers are direction-isolated, so they stay in place
  inside a sentence that mixes both.
- Spacing uses logical properties (`ms-2`, `pe-4`, `text-start`), never
  left or right, so one stylesheet serves both directions.
```

That example shows the shape. The file and the history in it are invented.

## How to write

- **Lead with what must stay true, then why.**
- **Say what was rejected.** A decision is only recorded if the section
  names the alternative and why it lost.
- **Record the mistake.** If the first version did it another way and that
  was wrong, say what it did and what went wrong.
- **Give numbers with how they were measured.** No "fast" or "responsive".
- **State the limits.** What the app does not do: no passage highlighting,
  no accounts.
- **Use the glossary's words.** "Citation", "locator", "page label",
  "refusal", as `GLOSSARY.md` defines them. A concept with no glossary term
  is a sign to stop and check.
- **Plain sentences, present tense, no history** except a recorded
  mistake.
- **Never copy what lives elsewhere.** No event shapes, no API routes, no
  list of settings outside `.env.example`.
- **Show both languages** where an example involves text.
- Prettier formats Markdown too: run `npm run format` after editing.

## Comments

- A comment says why, not what, and stays short.
- A component or function gets a comment above it when its name and types
  don't say enough: what it guarantees, what the caller must not do.
- A file that mirrors a rule of the API names the API file it mirrors.
- Config files carry their reasons inline, as `eslint.config.mjs` and
  `.github/workflows/ci.yml` do.

## Before saying the docs are done

- Each item of "Keeping it true" was checked against the change.
- Every path, command and variable name in a touched section exists: open
  it or run it.
- `npm run format:check` passes.
