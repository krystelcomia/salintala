import { NextRequest } from "next/server";
import { dbAll, dbGet, dbRun, utcNow } from "@/lib/db";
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
  const reviews = await dbAll(
    `SELECT r.id, r.user_id, r.book_id, r.rating, r.comment, r.created_at, r.updated_at,
            u.username, u.full_name,
            (SELECT COUNT(*) FROM review_likes rl WHERE rl.review_id = r.id) AS likes_count,
            CASE WHEN EXISTS(SELECT 1 FROM review_likes rl WHERE rl.review_id = r.id AND rl.user_id = ?) THEN 1 ELSE 0 END AS user_has_liked
     FROM book_reviews r
     JOIN users u ON u.id = r.user_id
     WHERE r.book_id = ? AND r.is_hidden = 0
     ORDER BY r.created_at DESC`,
    [user?.id ?? -1, bookId]
  );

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
      { error: `Limitado ang iyong account sa pag-post ng pagsusuri: ${user.restriction_reason || "Makipag-ugnayan sa Tagapangasiwa"}` },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const bookId = Number.parseInt(id, 10);
    if (Number.isNaN(bookId)) {
      return Response.json({ error: "Hindi wastong ID ng aklat." }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const rating = Number(body.rating);
    const comment = sanitizeText(body.comment, 2000);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return Response.json({ error: "Ang marka ay dapat buong numero mula 1 hanggang 5 bituin." }, { status: 400 });
    }
    if (!comment || comment.length < 3) {
      return Response.json({ error: "Pakisulat ang komento (hindi bababa sa 3 karakter)." }, { status: 400 });
    }

    const book = await dbGet<{ id: number; title: string; publication_status: string }>(
      "SELECT id, title, publication_status FROM books WHERE id = ?",
      [bookId]
    );
    if (!book || book.publication_status !== "published") {
      return Response.json({ error: "Hindi natagpuan ang aklat." }, { status: 404 });
    }

    const existing = await dbGet(
      "SELECT id FROM book_reviews WHERE user_id = ? AND book_id = ?",
      [user.id, bookId]
    );
    if (existing) {
      return Response.json(
        { error: "Nakapagsumite ka na ng pagsusuri para sa aklat na ito. I-edit na lamang ang dati mong pagsusuri." },
        { status: 409 }
      );
    }

    const res = await dbRun(
      `INSERT INTO book_reviews (user_id, book_id, rating, comment)
       VALUES (?, ?, ?, ?)`,
      [user.id, bookId, rating, comment],
      { returningId: true }
    );

    await notifyAllAdmins({
      type: "new_review",
      title: "Bagong Pagsusuri sa Aklat",
      message: `Nagbigay si @${user.username} ng ${rating}/5 bituin sa "${book.title}".`,
      linkUrl: "/admin/reviews",
    });

    const created = await dbGet(
      `SELECT r.id, r.user_id, r.book_id, r.rating, r.comment, r.created_at, r.updated_at,
              u.username, u.full_name, 0 AS likes_count, 0 AS user_has_liked
       FROM book_reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.id = ?`,
      [res.lastInsertRowid]
    );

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

    const res = await dbRun(
      `UPDATE book_reviews
       SET rating = ?, comment = ?, updated_at = ?
       WHERE book_id = ? AND user_id = ?`,
      [rating, comment, utcNow(), bookId, user.id]
    );

    if (res.changes === 0) {
      return Response.json({ error: "Review not found for your account." }, { status: 404 });
    }

    const updated = await dbGet(
      `SELECT r.id, r.user_id, r.book_id, r.rating, r.comment, r.created_at, r.updated_at,
              u.username, u.full_name,
              (SELECT COUNT(*) FROM review_likes rl WHERE rl.review_id = r.id) AS likes_count,
              CASE WHEN EXISTS(SELECT 1 FROM review_likes rl WHERE rl.review_id = r.id AND rl.user_id = ?) THEN 1 ELSE 0 END AS user_has_liked
       FROM book_reviews r
       JOIN users u ON u.id = r.user_id
       WHERE r.book_id = ? AND r.user_id = ?`,
      [user.id, bookId, user.id]
    );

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

  const res = await dbRun(
    "DELETE FROM book_reviews WHERE book_id = ? AND user_id = ?",
    [bookId, auth.user.id]
  );

  if (res.changes === 0) {
    return Response.json({ error: "Review not found." }, { status: 404 });
  }

  return Response.json({ ok: true });
}
