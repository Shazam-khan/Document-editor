# Submission contents

## Repository

- `src/` — Next.js 15 App Router source (frontend + API routes)
  - `app/` — pages (`/`, `/login`, `/dashboard`, `/doc/[id]`) and API routes (`auth/{login,logout,me,signup}`, `documents`, `documents/[id]/share`, `documents/[id]/export`, `upload`)
  - `lib/` — `db` (Prisma singleton), `session` (iron-session), `permissions` (single chokepoint authorization), `render` (PM JSON → HTML), `http` (unified error responses)
  - `components/` — small shared client components (`LogoutButton`)
- `prisma/`
  - `schema.prisma` — Postgres schema (User, Document, Share)
  - `seed.ts` — three demo users + a sample shared document
- `tests/`
  - `render.test.ts` — ProseMirror JSON → HTML rendering (8 cases)
  - `permissions.test.ts` — owner/shared-editor/shared-viewer/no-access/missing (6 cases)

## Docs

- `README.md` — what works, local setup, deploy steps, project layout, what was cut, what's next
- `ARCHITECTURE.md` — design rationale, stack choices, data model, permission model, auto-save, upload/export pipelines, deployment plumbing
- `AI_WORKFLOW.md` — tools used, where AI sped up the work, what I changed or rejected, how I verified correctness, where I deliberately did *not* use AI
- `SUBMISSION.md` — this file

## To run locally

```bash
cp .env.example .env
# Paste your Neon (or any Postgres) connection string into DATABASE_URL
# Set SESSION_SECRET to any 32+ character random string

npm install
npm run db:push      # apply schema to your Postgres
npm run db:seed      # (optional) seed three demo users + a sample shared doc
npm run dev          # http://localhost:3000
```

Sign up with any email/password at `/login`, or use the seeded demo accounts
documented in **Reviewer credentials** below.

## To run the tests

```bash
npm test             # 14 tests across 2 files
```

## Reviewer credentials

Signup is open on the landing page — any email/password works. For
convenience, the seed script also creates three demo users (run by
`npm run db:seed` locally and by every Vercel build):

- `alice@demo.local` / `password` — owns the sample "Welcome to Ajaia Docs" doc, shared with bob
- `bob@demo.local` / `password` — already has the welcome doc shared with him
- `carol@demo.local` / `password` — no documents

Logging in as alice and bob in two browsers is the fastest way to see the
sharing flow in both directions.

## Live URL

**https://document-editor-peach.vercel.app/** (also in [`LIVE_URL.txt`](./LIVE_URL.txt))

Source: **https://github.com/Shazam-khan/Document-editor**

Submission folder: **https://drive.google.com/drive/folders/1MegPzAH-7CmqreKwtLB_U1Bf5jSf0VT3?usp=sharing**

Smoke-tested against the deployed build:
- Unauthenticated `/` → redirects to `/login` (307)
- Login as alice → cookie session set, `/api/auth/me` returns her user
- Alice's owned docs include "Welcome to Ajaia Docs"
- Bob logs in → same doc appears under "Shared with you", owner shown as Alice

So end-to-end auth, sharing, and persistence are all working against Neon.

## Walkthrough video

> **To be filled in.** Paste an unlisted Loom/YouTube URL into `VIDEO_URL.txt`.

## Status against the brief

| Brief requirement                       | Status                                                                 |
|-----------------------------------------|------------------------------------------------------------------------|
| Create, rename, edit, save, reopen      | ✅ Works                                                                |
| Bold / italic / underline               | ✅ Toolbar buttons + keyboard shortcuts via TipTap                      |
| Headings                                | ✅ H1, H2, H3, Paragraph                                                |
| Bulleted / numbered lists               | ✅                                                                      |
| File upload turning into a document     | ✅ `.txt`, `.md`/`.markdown`, `.docx`                                   |
| Document owner + grant access + visible distinction | ✅ Owner badge / Shared badge on dashboard, owner-only share dialog |
| Persistence across refresh              | ✅ Prisma + Postgres (Neon, shared between local dev and production)    |
| Setup + run instructions                | ✅ `README.md`                                                          |
| Live deployment                         | ✅ https://document-editor-peach.vercel.app/                             |
| Validation + error handling             | ✅ Zod schemas on all routes, central `errorResponse` helper             |
| At least one meaningful automated test  | ✅ 14 tests across rendering + permission boundary                       |
| Architecture note                       | ✅ `ARCHITECTURE.md`                                                     |
| AI workflow note                        | ✅ `AI_WORKFLOW.md`                                                      |
| Stretch                                 | ✅ Export to PDF + Markdown, plus role-based sharing (Editor / Viewer)   |

## What's incomplete

- **Walkthrough video** — to be recorded; URL will be added to `VIDEO_URL.txt`.
