import { dbGet, isPersistentDatabase, isPostgresMode } from "@/lib/db";

export async function GET() {
  try {
    const row = await dbGet<{ count: number }>("SELECT COUNT(*) AS count FROM genres");
    return Response.json({
      ok: true,
      genresCount: row?.count ?? 0,
      engine: isPostgresMode() ? "postgres" : "sqlite",
      persistent: isPersistentDatabase(),
    });
  } catch (error) {
    return Response.json(
      { ok: false, error: error instanceof Error ? error.message : "Database error" },
      { status: 500 }
    );
  }
}
