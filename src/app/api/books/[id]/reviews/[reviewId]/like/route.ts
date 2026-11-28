import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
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

  const db = getDb();
  const rev = db
    .prepare("SELECT id FROM book_reviews WHERE id = ? AND book_id = ? AND is_hidden = 0")
    .get(revId, bookId);
  if (!rev) {
    return Response.json({ error: "Review not found." }, { status: 404 });
  }

  const existing = db
    .prepare("SELECT id FROM review_likes WHERE review_id = ? AND user_id = ?")
    .get(revId, auth.user.id) as { id: number } | undefined;

  let liked = false;
  if (existing) {
    db.prepare("DELETE FROM review_likes WHERE id = ?").run(existing.id);
    liked = false;
  } else {
    db.prepare("INSERT INTO review_likes (review_id, user_id) VALUES (?, ?)").run(revId, auth.user.id);
    liked = true;
  }

  const countRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM review_likes WHERE review_id = ?")
    .get(revId) as { cnt: number };

  return Response.json({ liked, likesCount: countRow.cnt });
}
