---
name: implement
description: The steps for building a ticket, feature or fix in this repo, in order - understand, implement, check, run it in a browser, test, review by two separate agents, document. Use whenever asked to implement, build, add or fix something here, or to pick up a ticket.
argument-hint: "[ticket number or path]"
---

# Implementing a change

Eight steps, in this order. Each one ends with something you can show: a
list, a command's output, a report. Don't start a step until the one before
it has that.

The ticket: $ARGUMENTS

## 1. Understand

Read, before any code:

- **The ticket.** Tickets are files in the workspace folder that holds this
  repo: `../.scratch/<feature>/issues/NN-<slug>.md`, with the spec beside
  them at `../.scratch/<feature>/spec.md`. Given a number, find the file.
  Given no ticket, work from what was asked and say so.
- **The parts of the spec the ticket rests on**: for most tickets here, the
  stream contract and the "Web app" section.
- **`../GLOSSARY.md`** for the terms the ticket uses, and any ADR in
  `../docs/adr/` that covers the area.
- **The bundled Next.js guide for what you are about to touch**, in
  `node_modules/next/dist/docs/01-app/02-guides/`. This version differs
  from the one you remember. Which guide: `streaming.md`,
  `backend-for-frontend.md`, `authentication.md`, `data-security.md`,
  `internationalization.md`, `environment-variables.md`,
  `content-security-policy.md`, `server-and-client-boundary.md`,
  `forms.md`, `testing/`.
- **The code it touches**, and its section of the README.

Then write down, in your reply:

- What is to be built, in two or three sentences, in the glossary's words.
- The acceptance criteria, as a checklist.
- The cases to test: the normal path, each way it goes wrong, what the page
  looks like after each, in Arabic and in English. From the ticket, not
  from an implementation.
- What is out of scope.

Stop and ask if the ticket is blocked by one that isn't done, if a
criterion can be read two ways, if it needs something the API doesn't
serve yet, or if doing it would contradict an ADR. A wrong guess here costs
every later step.

## 2. Implement

- Follow `AGENTS.md` and the guide you read in step 1.
- Use the `shadcn` skill for components: they are added with its CLI into
  `src/components/ui/`, never written or copied by hand.
- Decide what runs on the server and what in the browser before writing a
  component. `"use client"` goes as low in the tree as it can. Nothing
  secret, and no address of the API, is imported by a client component.
- Every piece of interface text exists in both languages, in the same
  change.
- Build what the criteria ask for and nothing else. No refactoring on the
  way past; note it instead.
- Name things with the glossary's words.
- Dependencies with `npm install`. A new environment variable gets its
  `.env.example` entry now, not in step 7.

For a bug, do step 5's first test before this step: a test that fails
because of the bug.

## 3. Check

```bash
npm run format
npm run lint
npm run typecheck
npm run build
```

All four pass before going on. `npm run lint` also puts imports in order.
Fix the cause; a disabled rule names the rule and has a reason beside it.

In Claude Code two hooks do part of this on their own: each edited file is
formatted, and a turn cannot end while changed code fails format, lint or
types. Run the commands here anyway. The hooks are the net, not the step,
and they don't run the build.

## 4. Run it

Checks passing does not mean it works. Look at it in a browser:

```bash
npm run dev
```

If a dev server is already running for this project, `next dev` says so and
prints its address: use that one. It prints the browser's console errors in
its own output, so read the terminal after each look.

With whatever browser tool you have, go through:

- The normal case, and one case where it goes wrong.
- Both interface languages. In Arabic: is the page right to left, and does
  an English answer inside it still read left to right?
- A narrow window (360 pixels wide): nothing scrolls sideways.
- The keyboard only: every control reachable, focus visible, a panel that
  opens can be closed and returns focus.

It needs answers from the API: run the API from its own repo, or the
stand-in the browser tests use, and say which.

Keep what you saw: a screenshot, or the text of the page, and the terminal
output. Step 8 reports it. Stop the server if you started it.

Something looks or behaves wrong: it becomes the first test of step 5,
written to fail, before the fix.

No browser tool available: fetch the page with `curl`, say what that
showed, and say plainly that nobody has looked at it. Don't describe it as
working.

## 5. Test

Follow the `testing` skill. In short:

- One test per case from step 1's list, at the level the skill says.
- See each new test fail once: break the behaviour, watch it go red,
  restore it.
- A new page is added to `e2e/pages.ts`.
- `npm run test` and `npm run test:e2e` pass, and so does step 3 again.
- A test that failed once is a failing test. Find out why before going on;
  never report it as flaky. One that depends on timing is fixed to wait for
  the thing it needs.

## 6. Review

Two reviews by two separate agents, each in a fresh context, at the same
time:

- **`code-reviewer`**: the ticket's criteria, bugs, both languages,
  accessibility, conventions, the tests.
- **`security-reviewer`**: what a visitor, a document or the model's output
  can do through what was added.

Give each one the ticket's path and what to compare against (`main`, or
"uncommitted"). Nothing else: not what you built, not why, not what you are
unsure of. A reviewer told the author's reasoning tends to agree with it.
The one exception is a decision the maintainer made that the ticket does
not record: pass it on in the maintainer's words, as part of the ticket.

Their definitions are `.claude/agents/code-reviewer.md` and
`.claude/agents/security-reviewer.md`. An agent without subagents starts a
fresh session for each, with that file as its instructions.

Then, for each finding:

1. Check that it is real: read the line, reproduce it in the browser.
2. Real and a bug or a hole: write the test that shows it, then fix it.
3. Real and not a bug: fix it.
4. Not real, or not worth doing: say why, in one line. Don't fix what isn't
   broken to make a reviewer happy.

After the fixes:

- Repeat steps 3 and 5 in full.
- A fix that changed code that runs, not only a test or a page of docs:
  do step 4 again for what it touched.
- The fixes changed how the feature works: review once more, and only once.
  What a second round of fixes changes goes unreviewed; say so in the
  report.

The same holds for a fix made after the commit, such as a failure in CI:
checks, tests and step 4 again before it is committed.

## 7. Document

Follow the `documentation` skill: go down its "Keeping it true" list
against the change. Docs go in the same commit as the code.

## 8. Report

End with:

- Each acceptance criterion: met or not, and the evidence (the test, or
  what step 4 showed).
- What was run and its result: checks, build, tests.
- Each review finding and what was done with it.
- Anything not done, not looked at in a browser, or left for a person to
  decide.

Scratch files (a trial script, a sample document, a screenshot) are made
outside the repo, in a temporary folder, and never in its root.

Don't commit unless asked. Stage files by name, not with `git add -A`, and
read `git status` first. When asked: one commit with code, tests and docs
together, in the style of `git log` (`feat(ui): ...`).

## Smaller changes

A typo, a comment, a one-line config change does not need all eight steps. Do
the ones that apply and say which you skipped and why. Anything that
changes what a person sees or what the server does gets steps 3, 4, 5 and 6
at least.
