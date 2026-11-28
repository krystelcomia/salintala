import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  try {
    const { id } = await context.params;
    const bookId = Number.parseInt(id, 10);
    if (Number.isNaN(bookId)) {
      return Response.json({ error: "Invalid book ID." }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const db = getDb();

    const book = db
      .prepare("SELECT id, publication_status FROM books WHERE id = ?")
      .get(bookId) as { id: number; publication_status: string } | undefined;
    if (!book || (book.publication_status !== "published" && user.role !== "admin")) {
      return Response.json({ error: "Book not found." }, { status: 404 });
    }

    const existing = db
      .prepare("SELECT * FROM reading_progress WHERE user_id = ? AND book_id = ?")
      .get(user.id, bookId) as
      | {
          id: number;
          status: string;
          is_favorite: number;
          progress_percent: number;
          started_at: string | null;
          completed_at: string | null;
        }
      | undefined;

    const requestedStatus =
      body.status === "want_to_read" || body.status === "reading" || body.status === "completed"
        ? body.status
        : undefined;
    const toggleFavorite = typeof body.isFavorite === "boolean" ? body.isFavorite : undefined;

    if (!existing) {
      const status = requestedStatus || "want_to_read";
      const isFav = toggleFavorite ? 1 : 0;
      const pct = status === "completed" ? 100 : 0;
      db.prepare(`
        INSERT INTO reading_progress (
          user_id, book_id, status, is_favorite, progress_percent,
          started_at, completed_at, last_position_label
        ) VALUES (
          ?, ?, ?, ?, ?,
          CASE WHEN ? IN ('reading','completed') THEN datetime('now') ELSE NULL END,
          CASE WHEN ? = 'completed' THEN datetime('now') ELSE NULL END,
          CASE WHEN ? = 'completed' THEN 'Marked as completed' WHEN ? = 'want_to_read' THEN 'Saved to Want to Read' ELSE 'Started' END
        )
      `).run(user.id, bookId, status, isFav, pct, status, status, status, status);
    } else {
      const nextStatus = requestedStatus ?? existing.status;
      const nextFav = toggleFavorite !== undefined ? (toggleFavorite ? 1 : 0) : existing.is_favorite;
      const nextPct = nextStatus === "completed" ? 100 : existing.progress_percent;
      db.prepare(`
        UPDATE reading_progress
        SET status = ?,
            is_favorite = ?,
            progress_percent = ?,
            started_at = CASE WHEN ? IN ('reading','completed') THEN COALESCE(started_at, datetime('now')) ELSE started_at END,
            completed_at = CASE WHEN ? = 'completed' THEN COALESCE(completed_at, datetime('now')) ELSE NULL END,
            updated_at = datetime('now')
        WHERE user_id = ? AND book_id = ?
      `).run(nextStatus, nextFav, nextPct, nextStatus, nextStatus, user.id, bookId);
    }

    const updated = db
      .prepare("SELECT * FROM reading_progress WHERE user_id = ? AND book_id = ?")
      .get(user.id, bookId);

    return Response.json({ libraryEntry: updated });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to update library." },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
  db.prepare("DELETE FROM reading_progress WHERE user_id = ? AND book_id = ?").run(auth.user.id, bookId);
  return Response.json({ ok: true });
}
