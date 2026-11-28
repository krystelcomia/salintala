import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const bookId = Number.parseInt(id, 10);
    if (Number.isNaN(bookId)) {
      return Response.json({ error: "Invalid book ID." }, { status: 400 });
    }

    const user = await getCurrentUser();
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const includeContent = searchParams.get("includeContent") === "1";
    const trackView = searchParams.get("trackView") === "1";

    const book = db
      .prepare(`
        SELECT b.*, g.slug AS genre_slug, g.name AS genre_name,
               bs.source_name, bs.source_url, bs.reading_url, bs.copyright_status,
               bs.license_info, bs.availability_type, bs.is_verified, bs.verified_at
        FROM books b
        JOIN genres g ON g.id = b.genre_id
        LEFT JOIN book_sources bs ON bs.book_id = b.id
        WHERE b.id = ?
      `)
      .get(bookId) as Record<string, unknown> | undefined;

    if (!book) {
      return Response.json({ error: "Book not found." }, { status: 404 });
    }

    if (book.publication_status !== "published" && user?.role !== "admin") {
      return Response.json({ error: "This book is not currently published." }, { status: 404 });
    }

    if (trackView) {
      db.prepare("UPDATE books SET total_views = total_views + 1 WHERE id = ?").run(bookId);
      if (user) {
        db.prepare("INSERT INTO book_views (user_id, book_id) VALUES (?, ?)").run(user.id, bookId);
      }
    }

    const chapters = db
      .prepare(
        includeContent
          ? `SELECT id, book_id, chapter_number, title, content, word_count, estimated_minutes
             FROM book_chapters WHERE book_id = ? ORDER BY chapter_number ASC`
          : `SELECT id, book_id, chapter_number, title, word_count, estimated_minutes
             FROM book_chapters WHERE book_id = ? ORDER BY chapter_number ASC`
      )
      .all(bookId);

    const stats = db
      .prepare(`
        SELECT
          (SELECT COUNT(*) FROM reading_progress WHERE book_id = ? AND status IN ('reading', 'completed')) AS readers_count,
          (SELECT COUNT(*) FROM reading_progress WHERE book_id = ? AND status = 'completed') AS completed_count,
          (SELECT ROUND(AVG(rating), 2) FROM book_reviews WHERE book_id = ? AND is_hidden = 0) AS avg_rating,
          (SELECT COUNT(*) FROM book_reviews WHERE book_id = ? AND is_hidden = 0) AS review_count
      `)
      .get(bookId, bookId, bookId, bookId);

    const userId = user?.id ?? -1;
    const progress = user
      ? db
          .prepare("SELECT * FROM reading_progress WHERE user_id = ? AND book_id = ?")
          .get(user.id, bookId) || null
      : null;

    const bookmarks = user
      ? db
          .prepare(`
            SELECT bm.*, c.title AS chapter_title
            FROM bookmarks bm
            LEFT JOIN book_chapters c ON c.id = bm.chapter_id
            WHERE bm.user_id = ? AND bm.book_id = ?
            ORDER BY bm.created_at DESC
          `)
          .all(user.id, bookId)
      : [];

    const reviews = db
      .prepare(`
        SELECT r.id, r.user_id, r.book_id, r.rating, r.comment, r.is_hidden, r.created_at, r.updated_at,
               u.username, u.full_name,
               (SELECT COUNT(*) FROM review_likes rl WHERE rl.review_id = r.id) AS likes_count,
               EXISTS(SELECT 1 FROM review_likes rl WHERE rl.review_id = r.id AND rl.user_id = ?) AS user_has_liked
        FROM book_reviews r
        JOIN users u ON u.id = r.user_id
        WHERE r.book_id = ? AND r.is_hidden = 0
        ORDER BY r.created_at DESC
      `)
      .all(userId, bookId);

    return Response.json({
      book,
      chapters,
      stats,
      progress,
      bookmarks,
      reviews,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to load book details." },
      { status: 500 }
    );
  }
}
