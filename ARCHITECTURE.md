# Architecture notes

## Goals and constraints

This is a 4-6 hour build. The brief asks for a "lightweight collaborative
document editor inspired by Google Docs" with creation, editing, file upload,
sharing, persistence, and shippability. The optimization is **depth on a few
core flows, not breadth on Google Docs feature parity**.

The three things that had to feel right:

1. **The editing experience** — toolbar response, formatting that survives a
   round-trip, auto-save without spinners that thrash.
2. **Sharing** — owner vs. shared distinction is visible on the dashboard,
   sharing is one click, and an unrelated user genuinely cannot see the
   document.
3. **Shippability** — a single `DATABASE_URL` + `SESSION_SECRET` are the only
   things a reviewer needs to wire up to run locally or deploy.

Everything else (real-time editing, comments, version history, OAuth,
WYSIWYG image embeds) was cut explicitly to protect those three.

## Stack and the "why"

| Choice                                    | Why                                                                                                                                                                                                                          |
|-------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Next.js 15 (App Router)**               | One framework for frontend, API, and SSR. Single Vercel deploy, no CORS to wire up. Server Components let the dashboard and editor page pre-load data with no client-side fetch waterfall.                                   |
| **TipTap + StarterKit**                   | Wraps ProseMirror with React bindings. StarterKit covers bold/italic/strike/inline-code/headings/lists/blockquote/code-block/undo-redo; small extensions add Underline, Link, TextAlign, and CharacterCount. Stores well-typed JSON (`editor.getJSON()`).                          |
| **Prisma + Postgres (Neon)**              | Same database for local dev and production via Neon's free tier — eliminates schema drift and the "works on my machine" class of bugs. Neon's serverless model fits Vercel's request-scoped functions, no connection-pool wiring needed.    |
| **iron-session**                          | Stateless signed cookies — no session table, no Redis. Plenty for a take-home.                                                                                                                                               |
| **mammoth + marked + turndown**           | Pure-JS converters, no native binaries. mammoth handles `.docx`, marked handles `.md`, turndown handles HTML→Markdown for exports.                                                                                          |
| **Vitest**                                | Faster than Jest, zero config beyond a path alias.                                                                                                                                                                           |

## Data model

```
User ─── 1:N ──> Document (owner) ─── 1:N ──> Share ─── N:1 ─── User
```

- `Document.content` is a string. Editor saves store ProseMirror JSON; file
  uploads store raw HTML directly. TipTap's `setContent` accepts both, and a
  small `proseMirrorToHtml` helper handles whichever form is in the column
  during export. This avoided either writing a server-side HTML→PM converter
  (would need jsdom) or normalizing on upload, and the format stabilizes to
  PM JSON after the first save.
- `Share` has a `(documentId, userId)` unique index, so upsert is one query.
  This also means the share API can use a single `POST` for both granting
  access and changing an existing role — the upsert path handles both.
- `role` is either `"editor"` (full edit) or `"viewer"` (read-only); enforced
  in `permissions.ts` and exposed in the share dialog as a per-row dropdown
  next to each person's name.

## Permission model

All access goes through `lib/permissions.ts → assertDocumentAccess(docId,
userId, mode)`. This is the single chokepoint. Two things worth calling out:

1. **Non-shared users get 404, not 403.** This prevents trivial ID
   enumeration — there's no way to learn which document IDs exist by probing.
2. The function returns `{ isOwner, canEdit }` so callers can render a
   read-only UI (the share dialog and delete button are hidden on the editor
   page for non-owners).

Every mutating route calls this helper before touching the database.

## Auto-save

Title and content each have an independent 500-600 ms debounce timer. The
save badge in the header shows `Saving…` → `Saved` so the user can see the
state. The router refreshes after a successful title save so the dashboard's
sidebar updates. Pending timers are flushed on unmount.

If the network call fails the badge turns red and the error is shown above
the editor — the user keeps their local edits, which is the recovery
behavior I'd want as a user.

## File upload pipeline

1. `multipart/form-data` POST to `/api/upload`
2. Server-side allowlist on file extension and a 5 MB size cap
3. Switch on extension:
   - `.docx` → `mammoth.convertToHtml({ buffer })`
   - `.md` / `.markdown` → `marked.parse`
   - `.txt` → split on blank lines, escape, wrap in `<p>` with `<br/>` for newlines
4. Document is created with `title` derived from the filename and `content`
   set to the resulting HTML

The "import" affordance is a single button in the dashboard. Failed uploads
display the server error inline.

## Export

Three formats from one endpoint:
- `?format=md` → renders to HTML via `proseMirrorToHtml`, runs Turndown, returns a `text/markdown` attachment
- `?format=html` → returns a self-contained HTML file
- `?format=pdf` → returns an HTML page that auto-invokes `window.print()` so the user can save via the browser's print dialog

The PDF approach trades a "real" PDF download for **zero Chromium dependency**
in the serverless function. A bundled Chromium adds ~50 MB to the function
size, well above Vercel's hobby plan limit. With more time I'd switch to
`@sparticuz/chromium` and a real PDF render.

## Deployment plumbing

`vercel-build`:
1. `prisma generate` — Prisma client for Postgres
2. `prisma db push --accept-data-loss --skip-generate` — applies the schema to the Neon DB
3. `tsx prisma/seed.ts` — reseeds demo users idempotently (uses `upsert`)
4. `next build`

This means **every Vercel deploy reseeds the demo users**, which is exactly
what I want for a reviewable demo. Demo data is upserted, so existing
documents aren't clobbered. `prisma db push` is also idempotent — applying
the same schema repeatedly is a no-op.

For real production work you'd swap `db push` for `prisma migrate deploy` and
keep migrations under version control. For a take-home, `db push` plus a
schema in source is enough.

## What this scale of app would look need at 10×

- Real auth (NextAuth + Google/Microsoft + email allowlist)
- Yjs server (Hocuspocus) for collaborative editing
- Postgres connection pooling via Neon's pooler endpoint (or PgBouncer for self-hosted)
- An object store (S3) for uploaded source files if we want to keep them
- DOMPurify on `.docx`/`.md` HTML before storing
- Migrations via `prisma migrate deploy` instead of `db push`
- Rate limiting on the upload route and login route
- An audit log on share grants/revocations
