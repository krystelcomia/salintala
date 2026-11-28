import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser, requireApiUser } from "@/lib/auth";
import { notifyAllAdmins } from "@/lib/notifications";
import { sanitizeText } from "@/lib/sanitize";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const bookId = Number.parseInt(id, 10);
  if (Number.isNaN(bookId)) {
    return Response.json({ error: "Invalid book ID." }, { status: 400 });
  }

  const user = await getCurrentUser();
  const db = getDb();
  const reviews = db
    .prepare(`
      SELECT r.id, r.user_id, r.book_id, r.rating, r.comment, r.created_at, r.updated_at,
             u.username, u.full_name,
             (SELECT COUNT(*) FROM review_likes rl WHERE rl.review_id = r.id) AS likes_count,
             EXISTS(SELECT 1 FROM review_likes rl WHERE rl.review_id = r.id AND rl.user_id = ?) AS user_has_liked
      FROM book_reviews r
      JOIN users u ON u.id = r.user_id
      WHERE r.book_id = ? AND r.is_hidden = 0
      ORDER BY r.created_at DESC
    `)
    .all(user?.id ?? -1, bookId);

  return Response.json({ reviews });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  if (user.status === "restricted") {
    return Response.json(
      { error: `Your account is restricted from posting reviews: ${user.restriction_reason || "Contact Admin"}` },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const bookId = Number.parseInt(id, 10);
    if (Number.isNaN(bookId)) {
      return Response.json({ error: "Invalid book ID." }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const rating = Number(body.rating);
    const comment = sanitizeText(body.comment, 2000);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return Response.json({ error: "Rating must be a whole number from 1 to 5 stars." }, { status: 400 });
    }
    if (!comment || comment.length < 3) {
      return Response.json({ error: "Please write a comment (at least 3 characters)." }, { status: 400 });
    }

    const db = getDb();
    const book = db
      .prepare("SELECT id, title, publication_status FROM books WHERE id = ?")
      .get(bookId) as { id: number; title: string; publication_status: string } | undefined;
    if (!book || book.publication_status !== "published") {
      return Response.json({ error: "Book not found." }, { status: 404 });
    }

    const existing = db
      .prepare("SELECT id FROM book_reviews WHERE user_id = ? AND book_id = ?")
      .get(user.id, bookId);
    if (existing) {
      return Response.json(
        { error: "You have already submitted a review for this book. Please edit your existing review instead." },
        { status: 409 }
      );
    }

    const res = db
      .prepare(`
        INSERT INTO book_reviews (user_id, book_id, rating, comment)
        VALUES (?, ?, ?, ?)
      `)
      .run(user.id, bookId, rating, comment);

    notifyAllAdmins({
      type: "new_review",
      title: "New Book Review Posted",
      message: `@${user.username} rated "${book.title}" ${rating}/5 stars.`,
      linkUrl: "/admin/reviews",
    });

    const created = db
      .prepare(`
        SELECT r.id, r.user_id, r.book_id, r.rating, r.comment, r.created_at, r.updated_at,
               u.username, u.full_name, 0 AS likes_count, 0 AS user_has_liked
        FROM book_reviews r
        JOIN users u ON u.id = r.user_id
        WHERE r.id = ?
      `)
      .get(Number(res.lastInsertRowid));

    return Response.json({ review: created }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to post review." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  if (user.status === "restricted") {
    return Response.json({ error: "Your account is restricted from editing reviews." }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const bookId = Number.parseInt(id, 10);
    const body = (await request.json()) as Record<string, unknown>;
    const rating = Number(body.rating);
    const comment = sanitizeText(body.comment, 2000);

    if (Number.isNaN(bookId) || !Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 3) {
      return Response.json({ error: "Provide valid rating (1-5) and comment (at least 3 chars)." }, { status: 400 });
    }

    const db = getDb();
    const res = db
      .prepare(`
        UPDATE book_reviews
        SET rating = ?, comment = ?, updated_at = datetime('now')
        WHERE book_id = ? AND user_id = ?
      `)
      .run(rating, comment, bookId, user.id);

    if (res.changes === 0) {
      return Response.json({ error: "Review not found for your account." }, { status: 404 });
    }

    const updated = db
      .prepare(`
        SELECT r.id, r.user_id, r.book_id, r.rating, r.comment, r.created_at, r.updated_at,
               u.username, u.full_name,
               (SELECT COUNT(*) FROM review_likes rl WHERE rl.review_id = r.id) AS likes_count,
               EXISTS(SELECT 1 FROM review_likes rl WHERE rl.review_id = r.id AND rl.user_id = ?) AS user_has_liked
        FROM book_reviews r
        JOIN users u ON u.id = r.user_id
        WHERE r.book_id = ? AND r.user_id = ?
      `)
      .get(user.id, bookId, user.id);

    return Response.json({ review: updated });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to update review." },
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
  const res = db
    .prepare("DELETE FROM book_reviews WHERE book_id = ? AND user_id = ?")
    .run(bookId, auth.user.id);

  if (res.changes === 0) {
    return Response.json({ error: "Review not found." }, { status: 404 });
  }

  return Response.json({ ok: true });
}
