# Ajaia Document Editor

A lightweight collaborative document editor — a focused slice of "Google Docs"
built as the Ajaia AI-Native Full Stack take-home. Next.js full-stack app with
a TipTap rich-text editor, email/password auth with open signup, role-based
document sharing, and exports.

**Live**: https://document-editor-peach.vercel.app/
**Source**: https://github.com/Shazam-khan/Document-editor
**Submission folder**: https://drive.google.com/drive/folders/1MegPzAH-7CmqreKwtLB_U1Bf5jSf0VT3?usp=sharing

## What works end-to-end

- **Auth** — email/password signup + sign in (tabbed form on the landing page), cookie sessions
- **Documents** — create, rename, edit, delete; ProseMirror-based rich text with bold, italic, underline, strikethrough, inline code, hyperlinks, headings (H1-H3), bullet/numbered lists, blockquote, code blocks, text alignment (left/center/right), live word/character count, undo/redo
- **Auto-save** — saves on the 600 ms debounce; saved indicator in the header
- **File import** — upload `.txt`, `.md`, or `.docx` to create a new document; formatting is preserved
- **Sharing** — owner can share by email with **Editor** or **Viewer** role, change role on existing shares in one click, and remove access; shared documents appear in a separate dashboard section
- **Permissions** — server-side checks on every read/write; non-shared users get a 404 (avoids ID enumeration); only owners can manage sharing or delete; viewers get a read-only editor + banner and cannot rename, edit content, or delete
- **Export** — Markdown, HTML, and "print/save as PDF" via the browser's print dialog
- **Persistence** — Prisma + Postgres (Neon); nothing is lost on refresh
- **Tests** — 14 Vitest unit tests covering render and permission logic

## Quick start

You'll need a Postgres database. The easiest path is a free
[Neon](https://neon.tech) database — sign up, create a project, and copy the
connection string.

```bash
cp .env.example .env
# Edit .env and paste your Neon connection string into DATABASE_URL
# Set SESSION_SECRET to any 32+ character random string

npm install
npm run db:push       # apply the schema to your Postgres
npm run db:seed       # (optional) seed three demo users + a sample shared doc
npm run dev           # http://localhost:3000
```

Sign up with any email/password from the landing page, or use the seeded
demo accounts if you ran `db:seed` — see the "Reviewer credentials" section
in [SUBMISSION.md](./SUBMISSION.md).

## Tests

```bash
npm test
```

Two test files (14 tests total):

- `tests/render.test.ts` — ProseMirror-JSON → HTML rendering used by the export
  endpoints. Verifies marks, lists, headings, HTML escaping, and the
  HTML-passthrough path used by uploaded `.md`/`.docx` files.
- `tests/permissions.test.ts` — Authorization logic. Mocks Prisma and verifies
  owner, shared editor, shared viewer, no-access, and non-existent-document
  cases. Importantly, no-access and missing both return 404 (no enumeration).

## Deploy to Vercel

1. **Import this repo into Vercel.** In project Settings → Environment Variables, add:
   - `DATABASE_URL` = your Neon connection string
   - `SESSION_SECRET` = any 32+ character random string
2. Vercel picks up the `vercel-build` script from `package.json` automatically
   (also pinned in `vercel.json`). It runs:
   - `prisma generate` — Prisma client for Postgres
   - `prisma db push --accept-data-loss --skip-generate` — applies the schema
   - `tsx prisma/seed.ts` — upserts the demo users (idempotent)
   - `next build`
3. Deploy. The demo users are reseeded on every build (via `upsert`), so the
   live URL is always usable with the credentials above without clobbering
   any user-created documents.

Both your local dev environment and the Vercel deploy talk to the same Neon
database by default. To isolate them, use Neon branches — create a separate
branch for production and point Vercel at that connection string.

## Project layout

```
src/
  app/
    api/                       # Route handlers (server)
      auth/{login,logout,me,signup}
      documents/{route,[id]/route,[id]/share,[id]/export}
      upload
    dashboard/                 # Server component listing owned + shared docs
    doc/[id]/                  # Editor page (server) + EditorView (client)
    login/
  components/                  # Small shared client components
  lib/
    db.ts                      # Prisma singleton
    session.ts                 # Iron-session cookie + HttpError
    permissions.ts             # assertDocumentAccess(docId, userId, mode)
    render.ts                  # ProseMirror JSON -> HTML (used by export)
    http.ts                    # Unified error responses
prisma/
  schema.prisma                # Postgres schema (3 models: User, Document, Share)
  seed.ts                      # Demo users + sample document
tests/
  render.test.ts
  permissions.test.ts
```

## What I intentionally deprioritized

- **Realtime collaborative editing** — the editor is single-writer with optimistic
  auto-save. Concurrent edits from two browsers would last-write-win.
  Implementing CRDT/OT (e.g. Yjs) is a serious engineering project on its
  own and was out of scope for the timebox.
- **Comments / suggestions / version history** — punted in favor of nailing the
  core editing + sharing + import + export flow.
- **OAuth / magic-link / email verification** — signup is open with
  email/password to keep reviewer setup to zero. For production I'd add
  NextAuth with Google + email verification + rate limiting on signup.
- **Sanitizing uploaded HTML** — `mammoth` and `marked` produce safe HTML and
  the data is rendered via TipTap (which re-parses through ProseMirror's
  schema, dropping unknown tags). For untrusted input on a public app I'd
  add DOMPurify on the server.

## What I'd build next with 2-4 more hours

1. **Improve session management** — currently iron-session signed cookies
   with no expiry, refresh, or device list. Move to short-lived sessions
   with refresh-on-activity, add a "sign out of all devices" action, and
   add CSRF protection on mutating routes.
2. **Image embeds in documents** — paste/upload images directly into the
   editor (TipTap has an Image extension). Upload pipeline would put the
   binary in S3 (or Vercel Blob), store the URL in the doc content, and
   render inline.
3. **Commenter role** — a third role between Viewer and Editor that can
   read the document and leave inline comments on selected text, but
   can't change the doc itself. Needs a `Comment` model
   (`documentId, userId, anchor, body, resolvedAt`) and a sidebar UI for
   threads, plus a permission tier in `permissions.ts` so commenting
   doesn't grant edit access.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the design rationale and
[AI_WORKFLOW.md](./AI_WORKFLOW.md) for how AI was used during this build.
