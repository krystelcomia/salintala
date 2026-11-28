import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function GET(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const db = getDb();
  const { searchParams } = new URL(request.url);
  const genre = sanitizeSingleLine(searchParams.get("genre") || "all", 80);
  const bookId = searchParams.get("bookId");
  const studentQ = sanitizeSingleLine(searchParams.get("student") || "", 120).toLowerCase();
  const dateFrom = sanitizeSingleLine(searchParams.get("from") || "", 20);
  const dateTo = sanitizeSingleLine(searchParams.get("to") || "", 20);

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (genre && genre !== "all") {
    where.push("g.slug = ?");
    params.push(genre);
  }
  if (bookId && bookId !== "all") {
    const parsedId = Number.parseInt(bookId, 10);
    if (!Number.isNaN(parsedId)) {
      where.push("b.id = ?");
      params.push(parsedId);
    }
  }
  if (studentQ) {
    const like = `%${studentQ}%`;
    where.push("(LOWER(u.full_name) LIKE ? OR LOWER(u.username) LIKE ? OR LOWER(COALESCE(u.student_id, '')) LIKE ?)");
    params.push(like, like, like);
  }
  if (dateFrom) {
    where.push("date(COALESCE(rp.last_read_at, rp.updated_at)) >= date(?)");
    params.push(dateFrom);
  }
  if (dateTo) {
    where.push("date(COALESCE(rp.last_read_at, rp.updated_at)) <= date(?)");
    params.push(dateTo);
  }

  const rows = db
    .prepare(`
      SELECT
        rp.id, rp.status, rp.progress_percent, rp.total_reading_seconds,
        rp.last_position_label, rp.last_read_at, rp.completed_at, rp.updated_at,
        u.id AS student_user_id, u.full_name AS student_name, u.username, u.student_id AS student_school_id,
        b.id AS book_id, b.title AS book_title, b.author AS book_author,
        g.name AS genre_name, g.slug AS genre_slug
      FROM reading_progress rp
      JOIN users u ON u.id = rp.user_id
      JOIN books b ON b.id = rp.book_id
      JOIN genres g ON g.id = b.genre_id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY COALESCE(rp.last_read_at, rp.updated_at) DESC
      LIMIT 250
    `)
    .all(...params);

  return Response.json({ activities: rows });
}
