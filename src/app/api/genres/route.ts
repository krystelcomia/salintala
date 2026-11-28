import { dbAll } from "@/lib/db";

export async function GET() {
  try {
    const genres = await dbAll(
      `SELECT g.id, g.slug, g.name, g.description, g.display_order,
              COUNT(CASE WHEN b.publication_status = 'published' THEN 1 END) AS book_count
       FROM genres g
       LEFT JOIN books b ON b.genre_id = g.id
       GROUP BY g.id
       ORDER BY g.display_order ASC`
    );
    return Response.json({ genres });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to load genres." },
      { status: 500 }
    );
  }
}
