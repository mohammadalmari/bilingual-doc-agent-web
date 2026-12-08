# Bilingual Doc Agent — Web

A public portfolio demo: an agent that answers questions over 50–200 public
government-style documents in Arabic and English (regulations, annual reports,
circulars; PDFs and spreadsheets). A person asks in Arabic or English and gets
an answer in the same language, with citations to the exact document and page.
It runs with a hosted model or fully offline with a local model, chosen by
configuration.

This repository is the Next.js chat UI (Arabic/English, RTL, clickable
citations that open the PDF at the cited page). The FastAPI service, LangGraph
agent, ingestion and evals live in the `bilingual-doc-agent-api` repository.

> Demo video / GIF: _coming in week 6_

## Getting started

Prerequisites: Node.js 22.18 or later (CI uses 24) and npm. The API should be
running locally (see the API repository; it serves on http://127.0.0.1:8000).

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. Pages live in `src/app/` and reload on save.

The app's server forwards questions to the address in `API_URL`; without it
every question fails. `.env.example` has it set for an API on this machine.

Sign in with `demo` / `demo`: in development the demo credential, the service
credential and the session secret have defaults (see "Signing in"). A
production build has none, and `npm run start` exits until `DEMO_USERNAME`,
`DEMO_PASSWORD`, `API_SERVICE_TOKEN` and `SESSION_SECRET` are set
(`.env.example` says what each is).

## Commands

| Command                | What it does                                                |
| ---------------------- | ----------------------------------------------------------- |
| `npm run dev`          | Start the dev server (Turbopack) on http://localhost:3000   |
| `npm run build`        | Production build                                            |
| `npm run start`        | Serve the production build (run `npm run build` first)      |
| `npm run lint`         | Run ESLint and auto-fix issues, including import order      |
| `npm run lint:check`   | Run ESLint without fixing (for CI)                          |
| `npm run format`       | Format all files with Prettier                              |
| `npm run format:check` | Check formatting without writing (for CI)                   |
| `npm run typecheck`    | Generate route types, then type check with `tsc --noEmit`   |
| `npm run test`         | Unit and component tests (Vitest), once                     |
| `npm run test:watch`   | The same, re-run on save                                    |
| `npm run test:e2e`     | Browser tests (Playwright) against a fresh production build |
| `npm run test:image`   | Build the container image, then run the browser tests on it |

The browser tests need a browser once: `npx playwright install chromium`.

## Layout

```text
src/
  app/
    [lang]/          the pages, under their interface language (/en, /ar):
                     the chat, conversations/[threadId]/ (an earlier
                     conversation reopened), and sign-in/
    actions/         Server Actions: signing in and out
    api/questions/   the endpoint the browser asks; it forwards to the API
    api/documents/   a document's file, and a sheet's rows, for the citation
                     panel, from the API
    api/conversations/
                     the list of earlier conversations, and one with its
                     turns, from the API
  components/
    chat/            the chat: the question box, an answer, a drafted report,
                     a citation chip, the citation panel, its PDF viewer and
                     its sheet table, the list of earlier conversations
    language-switch.tsx
                     the link to the other interface language
    sign-in-form.tsx, sign-out-button.tsx
                     the demo login's form and the button that ends it
    ui/              shadcn/ui components, added by its CLI
  lib/               the stream contract and its parsing, the interface texts
                     and languages, number isolation, the API's address,
                     the demo login's settings and session, how a citation's
                     title and page are named, documents' ids and addresses,
                     conversations and their parsing, a report's sections
                     and its Markdown file
  test/              setup for the unit tests
  instrumentation.ts stops a production server that lacks its settings
  proxy.ts           sends `/` to the browser's interface language, and a
                     visitor without a session to sign in
e2e/                 the browser tests, and the stand-in for the API
```

## The stream

A person types a question; the page posts it to this app's own
`/api/questions`, which forwards it to the API and passes the API's answer
back as it arrives. The answer is a stream of events; the page shows each one
as it comes, then replaces all of it with the complete answer.

- **The browser talks only to this app** (ADR 5). Five Route Handlers are
  the only code that calls the API, `src/app/api/questions/route.ts`,
  `src/app/api/documents/[id]/file/route.ts` and
  `src/app/api/documents/[id]/sheets/[sheet]/rows/route.ts` (see "Citations
  and the panel"), `src/app/api/conversations/route.ts` and
  `src/app/api/conversations/[threadId]/route.ts` (see "Conversations"), and `src/lib/api.ts`, which reads
  `API_URL`, cannot be imported by a client component: it is marked
  `server-only`, so doing so fails the build. Rejected: calling the API from
  the browser, which would put its address in the page and need it open to
  every origin.
- **The API is sent the question, the thread id of the conversation it
  continues, and nothing else.** No header or cookie of the visitor's is
  passed on, and the request cannot be redirected to another address. The
  body must be JSON, a question of 1 to 2000 characters, the API's own limit,
  and a thread id that is a UUID or none (`src/lib/question.ts`), checked
  before anything is forwarded. A thread id the API has no conversation for
  is answered 404.
- **The events are the API's stream contract**, defined in the API repo
  (`app/answering/events.py`, and "The stream contract" in its
  `docs/features/answering.md`). `src/lib/stream-contract.ts` mirrors it and
  checks every event before it is used; one that is not the contract's shape
  is skipped.
- **Events are read from `fetch`, not `EventSource`** (`src/lib/server-sent-events.ts`):
  `EventSource` can only send a GET, and a question is a POST.
- **A `final` event replaces everything streamed** (`src/lib/answer.ts`). A
  sentence whose citations did not hold is streamed and then left out of
  `final` (ADR 2), so only the final answer is one a person can rely on.
- **A refusal replaces it too** (`refusal` in `final`; `src/lib/answer.ts`):
  the documents do not contain the answer. Streamed text and its chips go:
  the API refuses an answer it retried and still could not cite after its
  sentences were streamed (ADR 2). The refusal is shown as the API wrote it,
  in the language of the question, in a box titled in the interface language
  (`src/components/chat/answer-view.tsx`). It is a note, not an alert:
  nothing went wrong, and the conversation already reads it out. Rejected:
  showing it as an ordinary answer, which a person could take for one, or as
  an error, which it is not.
- **An `error` event replaces it too.** Its message is shown as sent, in the
  language the API wrote it in. Text streamed before an error is not an
  answer and is removed.
- **A stream that ends without `final` or `error` is a failure**, said in the
  interface language: the API being down, the connection breaking, the app's
  own 3-minute limit on a stream.
- **A citation chip shows the document's title and the page, or the sheet
  and its rows** (`src/components/chat/citation-chip.tsx`): the title in the
  interface language when the document has one, and the place as "Citations
  and the panel" says. While streaming, a chip appears where its `citation` event
  arrived; in the final answer, after the sentence it belongs to.
- **Everything from the API is rendered as text.** Nothing from a document or
  the model is turned into markup.

## Citations and the panel

A citation chip names the document and its locator: a page, or a sheet and a
row range. Hovering it, or moving to it with the keyboard, previews the cited
passage; pressing it opens a side panel with the PDF at the cited page,
scrolled there and fitted to the panel's width, or with the cited rows of the
sheet as a table.

- **The page is named as a person would quote it** (`pageName` in
  `src/lib/citation.ts`): the page label the document prints, with the
  physical page beside it, as in `page iv (page 4 of the file)` and
  `صفحة iv (الصفحة 4 من الملف)`. A label that is the physical page's own
  number, in Western or Arabic-Indic digits (`12`, `١٢`), adds nothing and is
  left out. The viewer goes to the physical page: a label is shown, never
  used to find a page.
- **The preview is the citation's own snippet**, so hovering asks for
  nothing. It is also the chip's accessible description, so a screen reader
  hears it too. It takes its direction from its text.
- **The title is the one in the interface language** when the document has
  one, else the other, else the document's id (`shownTitle` in
  `src/lib/citation.ts`), marked with the language it is in.
- **The file comes through this app** (ADR 5):
  `src/app/api/documents/[id]/file/route.ts` checks the session (the proxy
  leaves `/api/` alone), accepts only an id the manifest's own rule allows
  (`isDocumentId` in `src/lib/document.ts`), and sends the API the id, one
  byte range and the service credential: nothing of the visitor's. It passes
  back only a PDF; a spreadsheet's file is answered as not found, since the
  panel shows a sheet as its rows. Rejected: framing the API's own
  file address, which needs the API exposed and which its
  `X-Frame-Options: DENY` refuses anyway.
- **A sheet locator is named by its sheet and rows**
  (`src/components/chat/locator-name.tsx`): `Tariffs · rows 4–9` and
  `التعرفة · الصفوف 4–9`, or `row 4` and `الصف 4` for one row. The sheet's
  name is shown as the workbook writes it, in its own direction.
- **A sheet citation shows the cited rows as a table**
  (`src/components/chat/sheet-table.tsx`), under the sheet's own headers,
  with each row's number in the sheet in the first column. A row the sheet
  leaves empty is not sent, so the numbers can skip. Numbers are shown as
  the sheet holds them, not reformatted with the interface's digits or
  separators, so they match the file. The table is the whole range the
  locator names: nothing in it is highlighted.
- **The rows come through this app** (ADR 5):
  `src/app/api/documents/[id]/sheets/[sheet]/rows/route.ts` checks the
  session, the id, the range (whole numbers from 1, in order) and the
  sheet's name (`isSheetName` in `src/lib/sheet.ts`), and sends the API
  those and the service credential. A name no workbook allows is refused:
  `/` would split it into two segments of the API's path, and `.` or `..`
  would name another of the API's addresses, even encoded. The API's answer
  is checked (`parseSheetRows`), and only what the table shows is passed
  on. Rejected: passing the API's answer through unread, which would send
  the browser whatever the API sent.
- **The sheet's name is kept as the API sends it.** Direction-formatting
  characters are taken out of every other text from the API, but the name
  is what the rows are asked for by: a changed name finds no sheet. It is
  shown inside a `<bdi>`, whose isolation ends whatever such a character
  opens.
- **The table reads in the interface's direction**: the row numbers at the
  start of the line, the left in English and the right in Arabic. Each
  header and text cell takes its direction from its own text, with its
  numbers isolated as in an answer. A number cell, and the row range in a
  chip or the panel's heading, is isolated left to right: unisolated in a
  right-to-left line, `-0.2` is drawn `0.2-` and `3–6` is drawn `6–3`. The
  browser tests measure where those characters are drawn, not only the
  markup. Rejected: laying the table out left to right in both, as a PDF's
  pages are: the API does not say which way a workbook runs, and a page
  whose labels run right to left with a table that runs the other way reads
  backwards.
- **The PDF is read a range at a time** (`src/components/chat/pdf-viewer.tsx`):
  64 KiB to start, then the parts the pages in view need. Opening a 2.2 MB
  World Bank report at its third page, then scrolling a long way down, took
  20 ranges (about 1.3 MB), counted in the dev server's log.
  The ranges are asked for by the panel and handed to pdf.js, not asked for
  by pdf.js from the address: pdf.js uses ranges only when the whole file's
  response states its length, and Next.js leaves `Content-Length` off every
  streamed response a Route Handler sends. The first version gave pdf.js the
  address, and it read every file whole.
- **pdf.js's own viewer** (`pdfjs-dist`), with nothing in the PDF that runs or
  reacts: annotations (links, forms), the editing tools and XFA are off. Its
  text can be selected. **No passage highlighting**: the panel shows the
  page, not where on it the passage is.
- **The panel takes its direction from the page**
  (`src/components/chat/citation-panel.tsx`): it opens at the end of the line,
  the right in English and the left in Arabic, and its heading reads in the
  interface's direction. The PDF's pages are laid out left to right in both:
  a document's layout is its own.
- **Closing the panel returns focus to the chip that opened it**, or to the
  question box when the final answer has replaced the streamed one, and that
  chip with it.
- **A session that has ended sends the visitor to sign in**, as a question
  does, rather than saying the document could not be loaded: trying again
  would fail the same way.

Limits: the API sends at most 500 rows of a range, the first ones; the panel
then says that only the first rows are shown. Dates are shown as the API sends
them, as ISO text (`2023-01-31`).

pdf.js ships character maps and standard-font data separately, and
neither is served. A PDF that needs them (CJK text, standard fonts it does not
embed) is drawn with the browser's fonts, or its text may be missing. The one
Arabic World Bank report tried needed neither. A link inside a PDF cannot be
followed. A refusal that replaces an answer while one of its citations is
open leaves the panel showing it until it is closed.

## Conversations

A person's first question starts a conversation, and each question after it
is a follow-up in it ("and in 2022?"), which the API reads against the turns
before. "Conversations" lists the earlier ones by their first question;
choosing one reopens it with its answers, citation chips and refusals as
they were. "New conversation" starts an empty one.

- **The thread id comes in the `final` event**, and the page sends it with
  every later question (`src/components/chat/chat.tsx`). The API keeps the
  turns and reads them itself; the page sends no history. A question that
  ends in an `error` starts no conversation, so the next one is new too.
- **A conversation has its own address**, `/en/conversations/<thread id>`,
  so reloading or coming back to it reopens it, and the language switch on
  it opens the same conversation in the other language. A new conversation
  takes its address with `history.replaceState` once its first answer is
  kept: the chat is not reloaded, and the answer stays on the page. Rejected:
  navigating to the new address, which would fetch the turns just shown and
  flash a loading state after every first answer.
- **A reopened conversation is fetched through this app**
  (`/api/conversations/<thread id>`), checked against the shapes in
  `src/lib/conversation.ts`, and shown with the same rendering as a live
  `final` (`turnAnswer` in `src/lib/answer.ts`), so a refusal is a refusal
  and each chip opens the panel. Only a UUID is ever put in the API's path.
  An unknown thread id says the conversation was not found, and nothing can
  be asked in it.
- **The list is fetched each time it opens**, so a conversation started
  since is in it (`src/components/chat/conversation-list.tsx`). It opens at
  the start of the line, the side the citation panel does not use. A title is
  shown in its own direction; the time of its latest answer in Western
  digits in both languages, as every other number in the interface.
- **Each visit to a chat page is a new chat.** With Cache Components, Next.js
  keeps the last few pages hidden with their state and shows one again when
  it is opened (Activity, the bundled `preserving-ui-state.md`). The chat is
  keyed on `useRouter().bfcacheId`, which changes on a link or a push and not
  on Back. The first version reset only the chat on the screen: "New
  conversation" from a reopened conversation brought back the `/en` page as
  it was left, answers and all. Back still shows a chat as it was left, and
  does not fetch its turns again.
- **A page left is hidden, and that aborts its answer.** Shown again by
  Back, the answer says it failed and the question box works. The first
  version kept waiting for the aborted answer, and Send stayed disabled
  until a reload.
- **The chat page follows its address.** A new conversation's address is
  set on the chat page itself, so Back from "New conversation" changes the
  address and not the page: the chat then reopens the conversation the
  address names (`threadInPath` in `src/lib/conversation.ts`). The first
  version showed an empty chat at the old conversation's address, and the
  next question started a new one.
- **Focus goes to the question box** of the chat that "New conversation" or
  a chosen conversation opens; the button that had it is on the page left,
  now hidden. A conversation opened in another tab (`onNavigate` on the
  link) leaves this page as it is.

Limits: the API lists the latest 50 conversations, with no next page; none
can be deleted; and with one shared login, everyone who signs in sees every
conversation.

## Reports

Asked for a report on a topic, the agent drafts one: sections, each a
heading and paragraphs, every paragraph cited. The chat shows it as headings
and paragraphs with citation chips after each paragraph, and once it is
complete a button saves it as a Markdown file.

- **The headings and paragraphs come from the report's structure, not from
  its Markdown** (`report` in `final`; `src/lib/report.ts`). The model's
  text is rendered as text, as an answer's is: no Markdown is parsed, so
  raw HTML, a `javascript:` link or a remote image in what it wrote is shown
  as the characters it wrote. Rejected: a Markdown renderer with a
  sanitiser, a dependency whose only work would be undoing what the API
  already gives as structure. Inline marks (`**bold**`) show as typed.
- **While it is written, the streamed Markdown is read into the same
  sections** (`streamedReport`): a stream whose text opens with `## ` is a
  report, each `## ` line a heading and each block a paragraph, its chips
  after it. The API streams a paragraph only once it is whole and cited,
  and the `final` replaces it all as for any answer.
- **Each heading and paragraph takes its direction from its own text**
  (`src/components/chat/report-view.tsx`), as a message does: an English
  report in the Arabic interface reads left to right.
- **The chips are the chips of an answer** and open the panel the same way.
- **The download is offered only once the report is final**: before it, the
  report may still lose a paragraph. It is made in the browser from the
  report the page already has, with no request (`reportMarkdown`). Each
  paragraph is followed by its citations written out as its chips name them,
  in the interface language: `(Annual Report 2023, page 4)`,
  `(التقرير السنوي 2023، صفحة 4)`; a sheet's rows are isolated left to
  right with U+2066 and U+2069, as on the chip, so that `3–6` is not drawn
  `6–3` in an Arabic line. The model's text is escaped in the file
  (`<`, `[`, `` ` ``, and a mark that would open a block at a line's start),
  so that it stays text wherever the file is opened. The file is
  `report.md`, or `تقرير.md` in the Arabic interface.
- **A reopened conversation shows its reports the same way**: the API keeps
  `report` with each turn.

Limits: no Word or PDF export and no editing (the spec leaves both out),
and the file has no title line, since the API sends the report's topic only
as the question.

## Language and direction

Every page is under its interface language, `/en` or `/ar`, which sets the
page's language and direction (`src/app/[lang]/layout.tsx`). The bare address
opens the one the browser asks for, and a link at the top of the page
switches to the other.

- **`/` follows the browser's `Accept-Language`** (`src/proxy.ts`,
  `preferredLanguage` in `src/lib/interface-language.ts`): Arabic when the
  browser ranks it above English, English otherwise, including when it names
  neither. The redirect is temporary and varies by that header, so no cache
  hands one browser's choice to another. Rejected: always opening `/en`,
  which made an Arabic reader find the switch in a language they may not
  read.
- **The switch names each language in itself** (`English`, `العربية`;
  `src/components/language-switch.tsx`), so a person who cannot read the
  page's language can still find their own. It opens the chat at the other
  language's address; on a reopened conversation, that conversation (see
  "Conversations"). On the chat page, a conversation started there does not
  follow: the switch was drawn before it had an address.

- **Every interface text is in `src/lib/dictionaries.ts`, in both languages.**
  A text missing from one is a type error. A page reads its dictionary on the
  server and passes it down, so the browser is sent one language.
- **A question and an answer take their direction from their own text**
  (`dir="auto"`), never from the interface: an English answer in the Arabic
  interface reads left to right.
- **The question box takes the interface's direction until a letter is
  typed**, then its text's. The first version used `dir="auto"` alone, and
  an empty box fell back to left to right: in the Arabic interface the cursor
  and the placeholder started on the left.
- **Numbers in a question or an answer are direction-isolated**
  (`isolateNumbers` in `src/lib/direction.ts`, drawn by
  `src/components/chat/message-text.tsx`). Left to the bidirectional
  algorithm, a number after an English name in an Arabic sentence
  (`في Northern Plant 18 بالمئة`) is drawn on the name's far side and the
  sentence reads out of order. A number joined to letters (`A4`,
  `COVID-19`) is left alone: it belongs with them.
- **The cost of isolating numbers, chosen:** an English title that ends in a
  number is split inside Arabic text. In `وفق Annual Report 2023 فإن`, 2023
  is drawn on the left of the title. Plain text cannot tell that number from
  one that belongs to the Arabic after it. Rejected: leaving a number after
  an English word unisolated, which scrambles the sentence above instead.
  Titles in citation chips are isolated whole and are not affected.
- **A citation chip is laid out in the interface's direction and isolated
  from the sentence around it**, and the title inside it takes its direction
  from itself. The title is marked with the language it is in (`lang`), which
  is not always the interface's: a document may have a title in one language
  only.
- **Direction-formatting characters are taken out of text from the API**
  before it is shown (`src/lib/stream-contract.ts`): the embeddings, overrides
  and isolates, U+202A to U+202E and U+2066 to U+2069. One of them in an
  answer would draw the chips beside other sentences than their own. The
  marks Arabic text uses (U+200E, U+200F, U+061C) are kept.
- **A screen reader is told the answer once.** The conversation is a live
  region; an answer is marked busy (`aria-busy`) while it is being written,
  and the final answer is a new element. This has not been tried with a
  screen reader yet.

## Signing in

The demo is reached only by signing in with one shared username and password;
there are no accounts. A visitor without a session is sent from any page to
`/en/sign-in` or `/ar/sign-in`, signs in, and is sent to the chat. "Sign out"
in the chat's header ends the session.

- **The credential is read from the environment** (`DEMO_USERNAME`,
  `DEMO_PASSWORD`; `src/lib/demo-login-settings.ts`) and compared in time
  that does not depend on where it differs (`src/lib/session.ts`). A wrong one
  is told it is wrong, not which half; the username is kept so only the
  password is typed again.
- **The session is a signed cookie, not a record on the server**
  (`demo-session`: `HttpOnly`, `SameSite=Lax`, `Secure` outside development,
  8 hours). It says only "signed in until", signed with HS256 by `jose`, as the
  bundled Next.js authentication guide recommends. The key is derived from
  `SESSION_SECRET` and the credential, so changing the password after a leak
  ends every session signed in with it. Rejected: sessions kept on the server,
  which would need a store for a demo with no accounts. The cost: a cookie
  copied before signing out still works until it expires.
- **Two places check the session.** `src/proxy.ts` sends a visitor without
  one to sign in, before any page; each Route Handler under `/api/` checks it
  again and answers 401, because that is where the API is reached and anyone
  can call it without the page. A page that renders nothing secret relies on the proxy
  alone.
- **The service credential goes with every forwarded question**, as
  `Authorization: Bearer <API_SERVICE_TOKEN>`, so the API can refuse anything
  that did not come through this app. It is read only on the server and never
  reaches the browser; a browser test looks through everything the browser is
  sent for it.
- **Development has defaults, production none.** Under `next dev` the
  credential is `demo` / `demo` and the service token is
  `dev-only-service-token`, the API's development default too, so the two run
  together with no setup. Anywhere else `src/instrumentation.ts` exits the
  server when a setting is missing, a secret is still its development default,
  or `SESSION_SECRET` is shorter than 32 characters. The username may stay
  `demo`; it is not a secret. The first version threw an error instead of
  exiting, and the server stayed up answering 500 to everything, looking
  healthy to whatever started it.

Limits: no limit on sign-in attempts, so the password must be long enough not
to be guessed; one credential for everyone, so access cannot be withdrawn
from one person.

## The container

The app also runs as a container, which is how the compose file in the API
repository starts it. The image is built from this folder and holds no
settings: every one, the API's address included, is an environment variable
given when the container starts.

```bash
docker build -t bilingual-doc-agent-web .
docker run --rm -p 3000:3000 --env-file <your settings file> bilingual-doc-agent-web
```

It needs the same five settings as `npm run start`: `API_URL`,
`DEMO_USERNAME`, `DEMO_PASSWORD`, `API_SERVICE_TOKEN` and `SESSION_SECRET`
(`.env.example` says what each is). Without the last four it exits at start,
naming what is missing. Without `API_URL` it starts, and every question
fails. Inside a container, `API_URL` must be an address the container can
reach: the API's service name on the compose network, not `127.0.0.1`.

- `Dockerfile` builds in three stages: install, build, and a run stage with
  only Next.js's standalone output, the server and the packages it uses, on
  Node 24 Alpine pinned by digest. It serves on port 3000, as the `node`
  user; the code is owned by root, so the server cannot rewrite it.
- Only the image's build asks for standalone output (`STANDALONE_BUILD=1`
  in `next.config.ts`): `npm run start` warns on a standalone build, and the
  browser tests start the app that way.
- `.dockerignore` keeps every `.env*` file out of the build. `next build`
  copies `.env` and `.env.production` into its standalone output, so without
  it a developer's settings would be baked into the image and read at every
  start.
- The API's address is read on each request (`src/lib/api.ts`), never at
  build: one image serves any environment. Setting it through `env` in
  `next.config.ts` would inline the build machine's value; the browser tests
  against the image fail if that happens.
- CI's `image` job builds the image with a complete settings file planted in
  the checkout, checks that the container still refuses to start without
  settings, then runs every browser test against the container.

Limits: the session cookie is `Secure` outside development, so a browser
keeps it only at `localhost` or over https; at any other plain-http address
signing in seems to work and the next page asks again. One container. Server Actions are encrypted with a key made at build
time, so several containers from one image agree, but containers from
separate builds do not; running more than one would need
`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` set at build. No health check is built
in: the sign-in page (`/en/sign-in`) answers without a session and serves as
one.

## Development

### Tooling

- [Next.js](https://nextjs.org) 16 (App Router, Turbopack, `cacheComponents`)
- [Tailwind CSS](https://tailwindcss.com) 4 and [shadcn/ui](https://ui.shadcn.com)
- TypeScript, ESLint 9 (flat config in `eslint.config.mjs`)
- [pdf.js](https://mozilla.github.io/pdf.js/) (`pdfjs-dist`) for the citation
  panel's viewer

This Next.js version has breaking changes compared with older releases. Check
the bundled docs in `node_modules/next/dist/docs/` before relying on older
APIs or conventions.

Lint rules (import order, base-path guard) are documented in `eslint.config.mjs`; most issues auto-fix with `npm run lint`.

### Checks

Before committing, run `npm run format:check`, `npm run lint:check`,
`npm run typecheck`, `npm run build`, `npm run test` and `npm run test:e2e`.
After a change to the `Dockerfile`, `.dockerignore`, `next.config.ts` or the
dependencies, also `npm run test:image` (it needs Docker). CI
(`.github/workflows/ci.yml`) runs all of them on every push to `main` and
every pull request.

### Tests

Two levels, and no test needs the real API, a model or a database.

- **Unit and component tests** (Vitest, Testing Library) sit beside the file
  they test, as `*.test.ts`: the pure functions (reading events, checking them
  against the contract, building an answer from them) and components with
  behaviour of their own.
- **Browser tests** (Playwright, in `e2e/`) run against a production build:
  what a person sees when they ask.

The API is replaced by a stand-in, `e2e/fake-api.mts`, a small server that
Playwright starts beside the app and that answers with the recorded streams in
`e2e/mocks.ts`, and with PDFs and a spreadsheet's rows for the citation panel
made in `e2e/documents.ts`: each page of a PDF says which page it is, so a test
can see which one is shown, and the sheet has an Arabic name, an empty row and
a negative number, so the encoding, the skipped row and the number's
direction are all in the tests. The app is pointed at it by `API_URL`, the setting that points
it at the real API, so the forwarding is in every test. Playwright's
`page.route` is not used for this: it only sees what the browser sends, and
the browser never calls the API.

- A test picks its stream by the question it asks. The recordings are typed
  from the stream contract, so a change to the contract stops them compiling.
- A stream that a test looks at before it ends waits 1.5 seconds before its
  last event.
- The stand-in refuses a request that carries a cookie, so a test fails if the
  app starts passing the visitor's on, and one without the service credential,
  so every chat test fails if the app stops sending it. It also refuses a
  document id the manifest could not hold, a sheet name with a `/` in it,
  rows that are not a range and a thread id that is not a UUID, so a test of
  an address typed by hand fails if the app passes one on.
- Its conversations are recorded in `e2e/mocks.ts` too. It answers a
  follow-up only when it is sent with its conversation's thread id, and the
  question that starts one only when it is sent with none, as the API refuses
  an unknown thread id: a page that sends the wrong one shows an error
  instead of the answer.
- The app is started with the test settings in `e2e/settings.ts`. A setup step
  (`e2e/sign-in.setup.ts`) signs in once through the sign-in page and keeps the
  session for the other tests; a test that must start signed out says so with
  `test.use({ storageState: signedOut })`. A page in `e2e/pages.ts` says
  whether it needs a session, and the sweeps see it with one or without.
- With `E2E_IMAGE` set to an image's name (`npm run test:image` does this),
  the same tests run against a container of that image instead of
  `npm run start`. The container is given its settings with `docker run -e`
  and reaches the stand-in through `host.docker.internal`, so the stand-in
  then listens on every address, not only loopback.
- A new page is added to `e2e/pages.ts`, with the states it can be in. The
  accessibility check (axe, WCAG 2.2 AA) and the narrow-screen check (nothing
  scrolls sideways at 360 pixels) go through every page, state and interface
  language listed there. The accessibility check waits for a state's
  transitions to end first: it once ran before an invalid field's text had
  faded to red, passed locally, and failed only in slower CI.

### Components

`src/components/ui/` holds shadcn/ui components as its CLI added them. One is
changed: the destructive `Alert` shows its description in the full
`destructive` colour, because the registry's 90% fails WCAG AA contrast on the
card (the accessibility check caught it). Re-adding `alert` with `--overwrite`
would undo that, and the check would fail again.
