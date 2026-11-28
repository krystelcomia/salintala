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
  const status = sanitizeSingleLine(searchParams.get("status") || "all", 30);

  const where: string[] = ["u.role = 'student'"];
  const params: Array<string | number> = [];

  if (status && status !== "all") {
    where.push("u.status = ?");
    params.push(status);
  }
  if (q) {
    const like = `%${q}%`;
    where.push(`(
      LOWER(u.full_name) LIKE ?
      OR LOWER(u.username) LIKE ?
      OR LOWER(u.email) LIKE ?
      OR LOWER(COALESCE(u.student_id, '')) LIKE ?
    )`);
    params.push(like, like, like, like);
  }

  const students = db
    .prepare(`
      SELECT
        u.id, u.full_name, u.student_id, u.email, u.username, u.role, u.status,
        u.restriction_reason, u.last_login_at, u.created_at,
        COALESCE((SELECT COUNT(*) FROM reading_progress rp WHERE rp.user_id = u.id AND rp.status = 'reading'), 0) AS reading_count,
        COALESCE((SELECT COUNT(*) FROM reading_progress rp WHERE rp.user_id = u.id AND rp.status = 'completed'), 0) AS completed_count,
        COALESCE((SELECT SUM(total_reading_seconds) FROM reading_progress rp WHERE rp.user_id = u.id), 0) AS total_reading_seconds,
        COALESCE((SELECT COUNT(*) FROM book_reviews br WHERE br.user_id = u.id), 0) AS reviews_count,
        COALESCE((SELECT COUNT(*) FROM book_requests req WHERE req.user_id = u.id), 0) AS requests_count
      FROM users u
      WHERE ${where.join(" AND ")}
      ORDER BY u.created_at DESC, u.id DESC
    `)
    .all(...params);

  return Response.json({ students });
}
