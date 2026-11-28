import { getDb } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const db = getDb();

  const sessions = db
    .prepare(`
      SELECT
        rs.id, rs.book_id, rs.chapter_id, rs.started_at, rs.ended_at,
        rs.duration_seconds, rs.progress_after,
        b.title AS book_title, b.author AS book_author, b.cover_url, b.reading_type,
        g.name AS genre_name,
        bc.title AS chapter_title, bc.chapter_number
      FROM reading_sessions rs
      JOIN books b ON b.id = rs.book_id
      JOIN genres g ON g.id = b.genre_id
      LEFT JOIN book_chapters bc ON bc.id = rs.chapter_id
      WHERE rs.user_id = ?
      ORDER BY rs.ended_at DESC, rs.id DESC
      LIMIT 100
    `)
    .all(auth.user.id);

  const bookmarks = db
    .prepare(`
      SELECT
        bm.id, bm.book_id, bm.chapter_number, bm.position_ratio, bm.note, bm.excerpt, bm.created_at,
        b.title AS book_title, b.author AS book_author,
        bc.title AS chapter_title
      FROM bookmarks bm
      JOIN books b ON b.id = bm.book_id
      LEFT JOIN book_chapters bc ON bc.id = bm.chapter_id
      WHERE bm.user_id = ?
      ORDER BY bm.created_at DESC
    `)
    .all(auth.user.id);

  return Response.json({ sessions, bookmarks });
}
