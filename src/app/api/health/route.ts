import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const row = db.prepare("SELECT COUNT(*) AS count FROM genres").get() as { count: number };
    return Response.json({ ok: true, genresCount: row.count });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "Database error" },
      { status: 500 }
    );
  }
}
