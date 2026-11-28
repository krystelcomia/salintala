import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function GET(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const db = getDb();
  const { searchParams } = new URL(request.url);
  const q = sanitizeSingleLine(searchParams.get("q") || "", 120).toLowerCase();
  const visibility = sanitizeSingleLine(searchParams.get("visibility") || "all", 20);

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (visibility === "visible") where.push("r.is_hidden = 0");
  if (visibility === "hidden") where.push("r.is_hidden = 1");

  if (q) {
    const like = `%${q}%`;
    where.push("(LOWER(b.title) LIKE ? OR LOWER(u.full_name) LIKE ? OR LOWER(u.username) LIKE ? OR LOWER(r.comment) LIKE ?)");
    params.push(like, like, like, like);
  }

  const reviews = db
    .prepare(`
      SELECT r.*, u.full_name AS student_name, u.username, u.student_id AS student_school_id,
             b.title AS book_title, b.author AS book_author
      FROM book_reviews r
      JOIN users u ON u.id = r.user_id
      JOIN books b ON b.id = r.book_id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY r.created_at DESC
    `)
    .all(...params);

  return Response.json({ reviews });
}
