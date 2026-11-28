import { dbAll, dbGet } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  const statsRow = (await dbGet<{
    total_started: number;
    books_completed: number;
    currently_reading: number;
    total_reading_seconds: number;
    avg_progress: number;
  }>(
    `SELECT
       COUNT(CASE WHEN status IN ('reading', 'completed') THEN 1 END) AS total_started,
       COUNT(CASE WHEN status = 'completed' THEN 1 END) AS books_completed,
       COUNT(CASE WHEN status = 'reading' THEN 1 END) AS currently_reading,
       COALESCE(SUM(total_reading_seconds), 0) AS total_reading_seconds,
       COALESCE(ROUND(CAST(AVG(CASE WHEN status IN ('reading', 'completed') THEN progress_percent END) AS NUMERIC), 1), 0) AS avg_progress
     FROM reading_progress
     WHERE user_id = ?`,
    [user.id]
  )) ?? {
    total_started: 0,
    books_completed: 0,
    currently_reading: 0,
    total_reading_seconds: 0,
    avg_progress: 0,
  };

  const sessionCountRow = (await dbGet<{ sessions_count: number }>(
    "SELECT COUNT(*) AS sessions_count FROM reading_sessions WHERE user_id = ?",
    [user.id]
  )) ?? { sessions_count: 0 };

  const continueReading = await dbAll(
    `SELECT
       b.id, b.title, b.author, b.cover_url, b.reading_type, b.estimated_reading_minutes,
       g.name AS genre_name, g.slug AS genre_slug,
       rp.progress_percent, rp.current_chapter_number, rp.scroll_offset_ratio,
       rp.last_position_label, rp.last_read_at, rp.total_reading_seconds,
       COALESCE((SELECT COUNT(*) FROM book_chapters bc WHERE bc.book_id = b.id), 0) AS chapter_count
     FROM reading_progress rp
     JOIN books b ON b.id = rp.book_id
     JOIN genres g ON g.id = b.genre_id
     WHERE rp.user_id = ? AND rp.status = 'reading' AND b.publication_status = 'published'
     ORDER BY COALESCE(rp.last_read_at, rp.updated_at) DESC`,
    [user.id]
  );

  const historyGenres = await dbAll<{ genre_id: number; weight: number }>(
    `SELECT b.genre_id, COUNT(*) AS weight
     FROM (
       SELECT book_id FROM reading_progress WHERE user_id = ?
       UNION ALL
       SELECT book_id FROM book_views WHERE user_id = ?
     ) engagement
     JOIN books b ON b.id = engagement.book_id
     GROUP BY b.genre_id
     ORDER BY weight DESC`,
    [user.id, user.id]
  );

  const preferredGenreIds =
    user.preferred_genres.length > 0
      ? (
          await dbAll<{ id: number }>(
            `SELECT id FROM genres WHERE slug IN (${user.preferred_genres.map(() => "?").join(",")})`,
            user.preferred_genres
          )
        ).map((r) => r.id)
      : [];

  const combinedGenreIds = Array.from(
    new Set([...historyGenres.map((h) => h.genre_id), ...preferredGenreIds])
  );

  const recommendedBooks = await dbAll(
    `SELECT
       b.id, b.title, b.author, b.description, b.cover_url, b.reading_type, b.is_featured,
       b.estimated_reading_minutes, b.total_views,
       g.id AS genre_id, g.name AS genre_name, g.slug AS genre_slug,
       COALESCE(rev.avg_rating, 0) AS avg_rating,
       COALESCE(rev.review_count, 0) AS review_count,
       COALESCE(prog.readers_count, 0) AS readers_count,
       up.status AS user_reading_status,
       COALESCE(up.progress_percent, 0) AS user_progress_percent
     FROM books b
     JOIN genres g ON g.id = b.genre_id
     LEFT JOIN (
       SELECT book_id, ROUND(CAST(AVG(rating) AS NUMERIC), 2) AS avg_rating, COUNT(*) AS review_count
       FROM book_reviews WHERE is_hidden = 0 GROUP BY book_id
     ) rev ON rev.book_id = b.id
     LEFT JOIN (
       SELECT book_id, COUNT(*) AS readers_count
       FROM reading_progress WHERE status IN ('reading', 'completed') GROUP BY book_id
     ) prog ON prog.book_id = b.id
     LEFT JOIN reading_progress up ON up.book_id = b.id AND up.user_id = ?
     WHERE b.publication_status = 'published'
       AND (up.status IS NULL OR up.status = 'want_to_read')
     ORDER BY
       CASE WHEN b.genre_id IN (${combinedGenreIds.length ? combinedGenreIds.join(",") : "-1"}) THEN 0 ELSE 1 END ASC,
       b.is_featured DESC,
       avg_rating DESC,
       readers_count DESC,
       b.id ASC
     LIMIT 6`,
    [user.id]
  );

  const featuredBook = await dbGet(
    `SELECT
       b.id, b.title, b.author, b.description, b.synopsis, b.cover_url, b.reading_type,
       b.estimated_reading_minutes, b.publication_year,
       g.name AS genre_name, g.slug AS genre_slug,
       COALESCE((SELECT ROUND(CAST(AVG(rating) AS NUMERIC), 2) FROM book_reviews WHERE book_id = b.id AND is_hidden = 0), 0) AS avg_rating,
       COALESCE((SELECT COUNT(*) FROM reading_progress WHERE book_id = b.id AND status IN ('reading','completed')), 0) AS readers_count
     FROM books b
     JOIN genres g ON g.id = b.genre_id
     WHERE b.publication_status = 'published'
     ORDER BY b.is_featured DESC, b.total_views DESC, b.id ASC
     LIMIT 1`
  );

  const popularBooks = await dbAll(
    `SELECT
       b.id, b.title, b.author, b.description, b.cover_url, b.reading_type, b.estimated_reading_minutes,
       g.name AS genre_name, g.slug AS genre_slug,
       COALESCE(rev.avg_rating, 0) AS avg_rating,
       COALESCE(rev.review_count, 0) AS review_count,
       COALESCE(prog.readers_count, 0) AS readers_count,
       up.status AS user_reading_status,
       COALESCE(up.progress_percent, 0) AS user_progress_percent
     FROM books b
     JOIN genres g ON g.id = b.genre_id
     LEFT JOIN (
       SELECT book_id, ROUND(CAST(AVG(rating) AS NUMERIC), 2) AS avg_rating, COUNT(*) AS review_count
       FROM book_reviews WHERE is_hidden = 0 GROUP BY book_id
     ) rev ON rev.book_id = b.id
     LEFT JOIN (
       SELECT book_id, COUNT(*) AS readers_count
       FROM reading_progress WHERE status IN ('reading', 'completed') GROUP BY book_id
     ) prog ON prog.book_id = b.id
     LEFT JOIN reading_progress up ON up.book_id = b.id AND up.user_id = ?
     WHERE b.publication_status = 'published'
     ORDER BY readers_count DESC, b.total_views DESC, avg_rating DESC, b.id ASC
     LIMIT 6`,
    [user.id]
  );

  const recentlyAddedBooks = await dbAll(
    `SELECT
       b.id, b.title, b.author, b.description, b.cover_url, b.reading_type, b.estimated_reading_minutes, b.created_at,
       g.name AS genre_name, g.slug AS genre_slug,
       COALESCE(rev.avg_rating, 0) AS avg_rating,
       COALESCE(rev.review_count, 0) AS review_count,
       COALESCE(prog.readers_count, 0) AS readers_count,
       up.status AS user_reading_status,
       COALESCE(up.progress_percent, 0) AS user_progress_percent
     FROM books b
     JOIN genres g ON g.id = b.genre_id
     LEFT JOIN (
       SELECT book_id, ROUND(CAST(AVG(rating) AS NUMERIC), 2) AS avg_rating, COUNT(*) AS review_count
       FROM book_reviews WHERE is_hidden = 0 GROUP BY book_id
     ) rev ON rev.book_id = b.id
     LEFT JOIN (
       SELECT book_id, COUNT(*) AS readers_count
       FROM reading_progress WHERE status IN ('reading', 'completed') GROUP BY book_id
     ) prog ON prog.book_id = b.id
     LEFT JOIN reading_progress up ON up.book_id = b.id AND up.user_id = ?
     WHERE b.publication_status = 'published'
     ORDER BY b.created_at DESC, b.id DESC
     LIMIT 6`,
    [user.id]
  );

  return Response.json({
    stats: {
      totalStarted: statsRow.total_started,
      booksCompleted: statsRow.books_completed,
      currentlyReading: statsRow.currently_reading,
      totalReadingSeconds: statsRow.total_reading_seconds,
      avgProgress: statsRow.avg_progress,
      sessionsCount: sessionCountRow.sessions_count,
    },
    featuredBook,
    continueReading,
    recommendedBooks,
    popularBooks,
    recentlyAddedBooks,
  });
}
