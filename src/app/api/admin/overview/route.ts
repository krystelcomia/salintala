import { dbAll, dbGet } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const summary = await dbGet(
    `SELECT
       (SELECT COUNT(*) FROM users WHERE role = 'student') AS total_students,
       (SELECT COUNT(*) FROM users WHERE role = 'student' AND status = 'active') AS active_students,
       (SELECT COUNT(*) FROM books WHERE publication_status = 'published') AS total_books,
       (SELECT COUNT(*) FROM books) AS total_catalog_books,
       (SELECT COUNT(*) FROM reading_progress WHERE status = 'reading') AS books_being_read,
       (SELECT COUNT(*) FROM reading_progress WHERE status = 'completed') AS books_completed,
       (SELECT COUNT(*) FROM reading_sessions) AS total_reading_sessions,
       (SELECT COUNT(*) FROM book_requests WHERE status IN ('pending', 'under_review')) AS pending_requests,
       (SELECT COUNT(*) FROM book_reviews) AS total_reviews`
  );

  const registrationTrends = await dbAll(
    `SELECT substr(created_at, 1, 10) AS date, COUNT(*) AS count
     FROM users
     WHERE role = 'student'
     GROUP BY substr(created_at, 1, 10)
     ORDER BY date ASC
     LIMIT 30`
  );

  const mostReadBooks = await dbAll(
    `SELECT b.id, b.title, b.author, g.name AS genre_name,
            COUNT(DISTINCT rp.user_id) AS readers_count,
            COALESCE((SELECT COUNT(*) FROM reading_sessions rs WHERE rs.book_id = b.id), 0) AS sessions_count
     FROM books b
     JOIN genres g ON g.id = b.genre_id
     LEFT JOIN reading_progress rp ON rp.book_id = b.id AND rp.status IN ('reading', 'completed')
     WHERE b.publication_status = 'published'
     GROUP BY b.id, b.title, b.author, g.name, b.total_views
     ORDER BY readers_count DESC, sessions_count DESC, b.total_views DESC
     LIMIT 6`
  );

  const popularGenres = await dbAll(
    `SELECT g.name, g.slug,
            COUNT(DISTINCT CASE WHEN b.publication_status = 'published' THEN b.id END) AS book_count,
            COUNT(DISTINCT rp.id) AS reader_entries
     FROM genres g
     LEFT JOIN books b ON b.genre_id = g.id
     LEFT JOIN reading_progress rp ON rp.book_id = b.id AND rp.status IN ('reading', 'completed')
     GROUP BY g.id, g.name, g.slug
     HAVING COUNT(DISTINCT CASE WHEN b.publication_status = 'published' THEN b.id END) > 0
         OR COUNT(DISTINCT rp.id) > 0
     ORDER BY reader_entries DESC, book_count DESC
     LIMIT 8`
  );

  const completionRates = await dbAll(
    `SELECT b.id, b.title,
            COUNT(CASE WHEN rp.status IN ('reading', 'completed') THEN 1 END) AS started_count,
            COUNT(CASE WHEN rp.status = 'completed' THEN 1 END) AS completed_count,
            CASE
              WHEN COUNT(CASE WHEN rp.status IN ('reading', 'completed') THEN 1 END) = 0 THEN 0
              ELSE ROUND(
                CAST(
                  100.0 * COUNT(CASE WHEN rp.status = 'completed' THEN 1 END) /
                  COUNT(CASE WHEN rp.status IN ('reading', 'completed') THEN 1 END)
                AS NUMERIC), 1
              )
            END AS completion_rate
     FROM books b
     LEFT JOIN reading_progress rp ON rp.book_id = b.id
     WHERE b.publication_status = 'published'
     GROUP BY b.id, b.title
     ORDER BY completion_rate DESC, started_count DESC
     LIMIT 6`
  );

  const readingActivityByDay = await dbAll(
    `SELECT substr(ended_at, 1, 7) AS period,
            COUNT(*) AS sessions_count,
            COALESCE(SUM(duration_seconds), 0) AS total_seconds
     FROM reading_sessions
     GROUP BY substr(ended_at, 1, 7)
     ORDER BY period ASC
     LIMIT 12`
  );

  const engagementBreakdown = await dbGet(
    `SELECT
       COUNT(CASE WHEN status = 'reading' THEN 1 END) AS reading_count,
       COUNT(CASE WHEN status = 'completed' THEN 1 END) AS completed_count,
       COUNT(CASE WHEN status = 'want_to_read' THEN 1 END) AS want_to_read_count,
       COUNT(CASE WHEN is_favorite = 1 THEN 1 END) AS favorites_count
     FROM reading_progress`
  );

  const recentLogs = await dbAll(
    `SELECT l.*, u.full_name AS admin_name, u.username AS admin_username
     FROM admin_activity_logs l
     JOIN users u ON u.id = l.admin_id
     ORDER BY l.created_at DESC, l.id DESC
     LIMIT 10`
  );

  return Response.json({
    summary,
    charts: {
      registrationTrends,
      mostReadBooks,
      popularGenres,
      completionRates,
      readingActivityByDay,
      engagementBreakdown,
    },
    recentLogs,
  });
}
