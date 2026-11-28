# SALINTALA — Digital Filipino Reading Library

**"Bawat Kuwento, May Pamana. Bawat Pahina, May Kaalaman."**

SALINTALA is a full-stack digital reading library dedicated to preserving and sharing Filipino and Tagalog literature — novels, poetry, epics, fables, folk tales, essays, and educational materials — with separate **Student** and **Administrator** portals.

## Key Features

- **Role-Based Authentication & Security**: Scrypt-salted password hashing (`node:crypto`), HTTP-only database-backed sessions, strict server-side route protection (`/student/*` vs `/admin/*`), student self-signup with duplicate checks (email, username, student ID), password recovery flow, and restricted/deactivated account enforcement.
- **Verified Real Public-Domain Catalog**: Pre-seeded with 15 real Filipino/Tagalog works verified against Project Gutenberg mirrors, Internet Archive, and Tagalog Wikisource (including *Noli Me Tangere*, *Florante at Laura*, *Ibong Adarna*, *Ang "Filibusterismo"*, *Urbana at Feliza*, *Banaag at Sikat*, *Ang Buhok ni Ester*, *Ang Dapat Mabatid ng Mga Tagalog*, and Tagalog fables/folktales).
- **Live Online Book Discovery (`/admin/discover`)**: Searches Internet Archive, Project Gutenberg collections, Tagalog Wikisource, Open Library, and Google Books; verifies destination & cover URLs before publishing; hosts full text only when copyright/license permits and links externally otherwise.
- **Immersive Reader (`/read/[id]`)**: Chapter navigation, Table of Contents, font size & line spacing controls, Light / Sepia / Dark reading themes, bookmarks with position notes, and automatic saving & restoration of exact chapter and scroll position.
- **Student Library, Reviews & Requests**: Personal shelves (`Currently Reading`, `Want to Read`, `Completed`, `Favorites`), 5-star reviews with edit/delete/likes and duplicate prevention, and full **Request a Book** workflow.
- **Admin Analytics, Moderation & Reports**: Live database KPIs, interactive SVG charts, individual student analytics, review moderation, audit logs, and CSV / PDF report exports.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Database & Provisioning Admins

- Active local relational database: `data/salintala.db` (auto-initialized and seeded on startup via `src/lib/db.ts` using Node 24's `node:sqlite`).
- Postgres/Supabase reference DDL with RLS policies: `supabase/schema.sql`.
- Default seeded administrator (override via `SALINTALA_ADMIN_EMAIL` / `SALINTALA_ADMIN_PASSWORD` before initial boot):
  - Email: `admin@salintala.ph`
  - Username: `admin_salintala`
- To provision additional administrators via CLI:

```bash
node scripts/create-admin.mjs "Full Name" "admin2@salintala.ph" "admin2" "StrongPassword10+"
```

## Verification

```bash
npx tsc --noEmit
npm run build
```
