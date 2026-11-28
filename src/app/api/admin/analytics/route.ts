import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const db = getDb();
  const { searchParams } = new URL(request.url);
  const bookIdParam = searchParams.get("bookId");

  const books = db
    .prepare(`
      SELECT b.id, b.title, b.author, b.reading_type, b.publication_status, g.name AS genre_name,
             COUNT(DISTINCT CASE WHEN rp.status IN ('reading','completed') THEN rp.user_id END) AS started_count,
             COUNT(DISTINCT CASE WHEN rp.status = 'completed' THEN rp.user_id END) AS completed_count,
             COUNT(DISTINCT CASE WHEN rp.status = 'reading' THEN rp.user_id END) AS currently_reading_count,
             COALESCE(ROUND(AVG(CASE WHEN rp.status IN ('reading','completed') THEN rp.progress_percent END), 1), 0) AS avg_progress,
             COALESCE((SELECT COUNT(*) FROM reading_sessions rs WHERE rs.book_id = b.id), 0) AS sessions_count,
             COALESCE((SELECT ROUND(AVG(rating), 2) FROM book_reviews r WHERE r.book_id = b.id AND r.is_hidden = 0), 0) AS avg_rating,
             COALESCE((SELECT COUNT(*) FROM book_reviews r WHERE r.book_id = b.id AND r.is_hidden = 0), 0) AS review_count
      FROM books b
      JOIN genres g ON g.id = b.genre_id
      LEFT JOIN reading_progress rp ON rp.book_id = b.id
      GROUP BY b.id
      ORDER BY started_count DESC, sessions_count DESC, b.title ASC
    `)
    .all() as Array<Record<string, unknown>>;

  const selectedBookId = bookIdParam ? Number.parseInt(bookIdParam, 10) : Number(books[0]?.id || 0);
  const selectedBook = books.find((b) => Number(b.id) === selectedBookId) || books[0] || null;

  const activityTrend = selectedBook
    ? db
        .prepare(`
          SELECT substr(ended_at, 1, 10) AS date,
                 COUNT(*) AS sessions_count,
                 COALESCE(SUM(duration_seconds), 0) AS total_seconds
          FROM reading_sessions
          WHERE book_id = ?
          GROUP BY substr(ended_at, 1, 10)
          ORDER BY date ASC
          LIMIT 30
        `)
        .all(Number(selectedBook.id))
    : [];

  const readerRows = selectedBook
    ? db
        .prepare(`
          SELECT rp.*, u.full_name AS student_name, u.username, u.student_id AS student_school_id
          FROM reading_progress rp
          JOIN users u ON u.id = rp.user_id
          WHERE rp.book_id = ?
          ORDER BY COALESCE(rp.last_read_at, rp.updated_at) DESC
        `)
        .all(Number(selectedBook.id))
    : [];

  return Response.json({
    books,
    selectedBook,
    activityTrend,
    readerRows,
  });
}
