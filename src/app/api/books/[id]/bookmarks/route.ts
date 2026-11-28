import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const bookId = Number.parseInt(id, 10);
  if (Number.isNaN(bookId)) {
    return Response.json({ error: "Invalid book ID." }, { status: 400 });
  }

  const db = getDb();
  const bookmarks = db
    .prepare(`
      SELECT bm.*, c.title AS chapter_title
      FROM bookmarks bm
      LEFT JOIN book_chapters c ON c.id = bm.chapter_id
      WHERE bm.user_id = ? AND bm.book_id = ?
      ORDER BY bm.created_at DESC
    `)
    .all(auth.user.id, bookId);

  return Response.json({ bookmarks });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  try {
    const { id } = await context.params;
    const bookId = Number.parseInt(id, 10);
    if (Number.isNaN(bookId)) {
      return Response.json({ error: "Invalid book ID." }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const chapterNumber = Math.max(Number(body.chapterNumber) || 1, 1);
    const positionRatio = Math.min(Math.max(Number(body.positionRatio) || 0, 0), 1);
    const note = sanitizeSingleLine(body.note || "", 240);
    const excerpt = sanitizeSingleLine(body.excerpt || "", 240);

    const db = getDb();
    const chapter = db
      .prepare("SELECT id, title FROM book_chapters WHERE book_id = ? AND chapter_number = ?")
      .get(bookId, chapterNumber) as { id: number; title: string } | undefined;

    const result = db
      .prepare(`
        INSERT INTO bookmarks (user_id, book_id, chapter_id, chapter_number, position_ratio, note, excerpt)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `)
      .run(auth.user.id, bookId, chapter?.id ?? null, chapterNumber, positionRatio, note, excerpt);

    const created = db
      .prepare(`
        SELECT bm.*, c.title AS chapter_title
        FROM bookmarks bm
        LEFT JOIN book_chapters c ON c.id = bm.chapter_id
        WHERE bm.id = ?
      `)
      .get(Number(result.lastInsertRowid));

    return Response.json({ bookmark: created }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to save bookmark." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const bookId = Number.parseInt(id, 10);
  const { searchParams } = new URL(request.url);
  const bookmarkId = Number.parseInt(searchParams.get("bookmarkId") || "", 10);

  if (Number.isNaN(bookId) || Number.isNaN(bookmarkId)) {
    return Response.json({ error: "Invalid book or bookmark ID." }, { status: 400 });
  }

  const db = getDb();
  const res = db
    .prepare("DELETE FROM bookmarks WHERE id = ? AND book_id = ? AND user_id = ?")
    .run(bookmarkId, bookId, auth.user.id);

  if (res.changes === 0) {
    return Response.json({ error: "Bookmark not found." }, { status: 404 });
  }
  return Response.json({ ok: true });
}
