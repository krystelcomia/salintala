import { NextRequest } from "next/server";
import { dbGet, dbRun } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string; reviewId: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const { id, reviewId } = await context.params;
  const bookId = Number.parseInt(id, 10);
  const revId = Number.parseInt(reviewId, 10);
  if (Number.isNaN(bookId) || Number.isNaN(revId)) {
    return Response.json({ error: "Invalid ID." }, { status: 400 });
  }

  const rev = await dbGet(
    "SELECT id FROM book_reviews WHERE id = ? AND book_id = ? AND is_hidden = 0",
    [revId, bookId]
  );
  if (!rev) {
    return Response.json({ error: "Review not found." }, { status: 404 });
  }

  const existing = await dbGet<{ id: number }>(
    "SELECT id FROM review_likes WHERE review_id = ? AND user_id = ?",
    [revId, auth.user.id]
  );

  let liked = false;
  if (existing) {
    await dbRun("DELETE FROM review_likes WHERE id = ?", [existing.id]);
    liked = false;
  } else {
    await dbRun("INSERT INTO review_likes (review_id, user_id) VALUES (?, ?)", [
      revId,
      auth.user.id,
    ]);
    liked = true;
  }

  const countRow = await dbGet<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM review_likes WHERE review_id = ?",
    [revId]
  );

  return Response.json({ liked, likesCount: countRow?.cnt ?? 0 });
}
