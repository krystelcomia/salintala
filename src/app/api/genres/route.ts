import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const genres = db
      .prepare(`
        SELECT g.id, g.slug, g.name, g.description, g.display_order,
               COUNT(CASE WHEN b.publication_status = 'published' THEN 1 END) AS book_count
        FROM genres g
        LEFT JOIN books b ON b.genre_id = g.id
        GROUP BY g.id
        ORDER BY g.display_order ASC
      `)
      .all();
    return Response.json({ genres });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to load genres." },
      { status: 500 }
    );
  }
}
