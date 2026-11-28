import { getDb } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const db = getDb();

  const items = db
    .prepare(`
      SELECT
        rp.*,
        b.title, b.author, b.description, b.cover_url, b.reading_type,
        b.estimated_reading_minutes, b.publication_year,
        g.name AS genre_name, g.slug AS genre_slug,
        COALESCE((SELECT COUNT(*) FROM book_chapters bc WHERE bc.book_id = b.id), 0) AS chapter_count,
        COALESCE((SELECT ROUND(AVG(rating), 2) FROM book_reviews WHERE book_id = b.id AND is_hidden = 0), 0) AS avg_rating
      FROM reading_progress rp
      JOIN books b ON b.id = rp.book_id
      JOIN genres g ON g.id = b.genre_id
      WHERE rp.user_id = ? AND b.publication_status = 'published'
      ORDER BY COALESCE(rp.last_read_at, rp.updated_at) DESC
    `)
    .all(auth.user.id) as Array<Record<string, unknown>>;

  return Response.json({
    currentlyReading: items.filter((i) => i.status === "reading"),
    wantToRead: items.filter((i) => i.status === "want_to_read"),
    completed: items.filter((i) => i.status === "completed"),
    favorites: items.filter((i) => Number(i.is_favorite) === 1),
    all: items,
  });
}
