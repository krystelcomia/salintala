import { NextRequest } from "next/server";
import { dbGet, dbRun, utcNow } from "@/lib/db";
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

    const book = await dbGet<{ id: number; publication_status: string }>(
      "SELECT id, publication_status FROM books WHERE id = ?",
      [bookId]
    );
    if (!book || (book.publication_status !== "published" && user.role !== "admin")) {
      return Response.json({ error: "Book not found." }, { status: 404 });
    }

    const existing = await dbGet<{
      id: number;
      status: string;
      is_favorite: number;
      progress_percent: number;
      started_at: string | null;
      completed_at: string | null;
    }>("SELECT * FROM reading_progress WHERE user_id = ? AND book_id = ?", [user.id, bookId]);

    const requestedStatus =
      body.status === "want_to_read" || body.status === "reading" || body.status === "completed"
        ? body.status
        : undefined;
    const toggleFavorite = typeof body.isFavorite === "boolean" ? body.isFavorite : undefined;
    const nowStr = utcNow();

    if (!existing) {
      const status = requestedStatus || "want_to_read";
      const isFav = toggleFavorite ? 1 : 0;
      const pct = status === "completed" ? 100 : 0;
      const startedAt = status === "reading" || status === "completed" ? nowStr : null;
      const completedAt = status === "completed" ? nowStr : null;
      const label =
        status === "completed"
          ? "Minarkahang tapos na"
          : status === "want_to_read"
            ? "Nai-save sa Nais Basahin"
            : "Sinimulan";

      await dbRun(
        `INSERT INTO reading_progress (
           user_id, book_id, status, is_favorite, progress_percent,
           started_at, completed_at, last_position_label, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [user.id, bookId, status, isFav, pct, startedAt, completedAt, label, nowStr]
      );
    } else {
      const nextStatus = requestedStatus ?? existing.status;
      const nextFav = toggleFavorite !== undefined ? (toggleFavorite ? 1 : 0) : existing.is_favorite;
      const nextPct = nextStatus === "completed" ? 100 : existing.progress_percent;
      const nextStartedAt =
        nextStatus === "reading" || nextStatus === "completed"
          ? existing.started_at ?? nowStr
          : existing.started_at;
      const nextCompletedAt =
        nextStatus === "completed" ? existing.completed_at ?? nowStr : null;

      await dbRun(
        `UPDATE reading_progress
         SET status = ?,
             is_favorite = ?,
             progress_percent = ?,
             started_at = ?,
             completed_at = ?,
             updated_at = ?
         WHERE user_id = ? AND book_id = ?`,
        [nextStatus, nextFav, nextPct, nextStartedAt, nextCompletedAt, nowStr, user.id, bookId]
      );
    }

    const updated = await dbGet("SELECT * FROM reading_progress WHERE user_id = ? AND book_id = ?", [
      user.id,
      bookId,
    ]);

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

  await dbRun("DELETE FROM reading_progress WHERE user_id = ? AND book_id = ?", [
    auth.user.id,
    bookId,
  ]);
  return Response.json({ ok: true });
}
