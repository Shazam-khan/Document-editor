# AI workflow note

## Tools used

- **Claude Code (Opus 4.7)** as the primary pair-programming agent for the
  entire build. Used through the VS Code integration on Windows.
- **GitHub Copilot inline** (occasionally) for line-level completions in JSX
  while iterating on the editor toolbar.
- No code generation services (v0, Lovable, Bolt) were used — the goal of the
  brief is to evaluate judgment, and those tools produce code that I would
  have had to refactor heavily to make consistent with the rest.

## Where AI materially sped up the work

Roughly in order of largest impact:

1. **API route scaffolding.** Once I had the data model and permission helper
   nailed down, the route handlers (`/api/documents`, `/api/documents/[id]`,
   `/api/documents/[id]/share`, `/api/upload`, `/api/documents/[id]/export`)
   follow a near-identical shape: parse → authorize → mutate → return.
   Claude generated the first pass of each in seconds; I edited for
   consistency (error format, Zod schemas, status codes).
2. **TipTap toolbar.** The Tailwind classes and the active-state toggles per
   mark/node are repetitive and error-prone to type. AI nailed the pattern
   on the first shot.
3. **The Vitest mocks for the permission helper.** Mocking Prisma manually
   is tedious; describing the cases I wanted ("owner, shared editor, shared
   viewer, no access, missing doc, no ID enumeration") and letting AI write
   the harness saved ~15 minutes.
4. **The ProseMirror JSON-to-HTML renderer.** Knowing the rough shape of the
   JSON tree, AI produced a clean recursive function. I then added the
   HTML-passthrough case (for uploaded `.md`/`.docx` content that hasn't
   been re-saved yet) and the heading-level clamp myself, because those are
   project-specific decisions the model didn't have context for.

## What I changed or rejected

- **Two Prisma schemas (later reverted).** AI's first instinct was to use Postgres everywhere. I initially overrode it to ship a two-schema setup (SQLite for local dev, Postgres for Vercel) with a build-time swap script, on the theory that reviewers should be able to run `npm install && npm run dev` with no external dependencies. After actually wiring up Neon I cut that complexity back out — a Neon free DB is one signup, the schema-swap script was a moving part with no real payoff, and having local and production hit the same Postgres eliminates a whole class of schema-drift bugs. Net: AI's first instinct was right; I learned that the hard way.
- **404 vs 403 on permissions.** AI's first cut returned 403 for "you don't have access". I changed this to 404 so the response is identical to a missing document — prevents ID enumeration. (See the dedicated test in `tests/permissions.test.ts`.)
- **PDF export.** AI suggested bundling `puppeteer-core` + `@sparticuz/chromium`. I cut it: the function bundle would have exceeded Vercel's hobby plan limit. Replaced with a print-dialog page, which is honest about what it is and adds zero dependencies. Documented as a known trade-off in [ARCHITECTURE.md](./ARCHITECTURE.md).
- **Auto-save timing.** AI's first version saved on every keystroke. I added the 600 ms debounce, separate timers for title and content, and the explicit save-state badge so the user knows what's happening.
- **Sharing UX.** The first cut had a complex "people picker". I cut it back to an email input + role badge for v1, then re-expanded it once role-based perms were on the table — the final dialog has avatar + name + per-row role dropdown + remove, all driven by the existing single POST endpoint via upsert.
- **Upload format detection.** AI proposed sniffing MIME types. Filename extension is good enough at this scale and easier to reason about; MIME sniffing creates inconsistencies between browsers.

## How I verified correctness

- **Manual smoke testing** of every endpoint via `curl` during development.
  Logged in as alice, created a doc, shared with bob, switched cookies to
  bob, confirmed access. Switched to carol (no share), confirmed 404.
  Switched to no cookie, confirmed 401. Same drill for upload, edit, delete,
  share-revoke, and all three export formats. Output of these checks lives
  in the conversation transcript.
- **Build + typecheck** runs cleanly (`npm run build`) — Next.js + TypeScript
  fail the build on any type error, which catches a lot of LLM hallucinations
  about API shapes.
- **Unit tests** (`npm test`, 14 tests) cover the two pieces that would be
  expensive to verify by hand: the JSON-to-HTML renderer (used by all export
  paths) and the permission helper (the security boundary).
- **Real upload tests** of `.txt` and `.md` files through the dev server,
  confirming the resulting document opens with formatting preserved and that
  `.exe` is rejected with a 415.

## Where I deliberately did *not* lean on AI

- **The scope cuts** at the start (and the stretch-goal choice — PDF/Markdown
  over real-time collab). The brief explicitly evaluates judgment under
  time pressure; outsourcing that to the model defeats the purpose.
- **The data model.** Three tables, clear relations, indexed by the queries
  I actually run. I drew this on paper first.
- **The error-handling shape.** A single `errorResponse(err)` helper that
  understands `HttpError` and `ZodError`, used everywhere. AI's tendency
  was to inline `try/catch` per route — I refactored to consolidate.
- **The decision to ship a print-dialog "PDF" instead of a real PDF.** That
  was a deliberate plan-vs-platform-limits call.

## Net assessment

AI moved this from a comfortable 8-hour build into a 4-5 hour build, mostly
by eliminating the boilerplate of route handlers, Tailwind classes, and test
scaffolding. The interesting work — the data model, the permission boundary
(including the 404-not-403 enumeration defence), the upload pipeline shape,
the trade-off on PDF, and the deliberate iteration where I tried a two-schema
SQLite+Postgres setup and then reverted it once Neon was wired up — stayed
mine. That feels like the right division of labor for this role.
