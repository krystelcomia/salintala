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
  const status = sanitizeSingleLine(searchParams.get("status") || "all", 40);

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (status && status !== "all") {
    where.push("br.status = ?");
    params.push(status);
  }
  if (q) {
    const like = `%${q}%`;
    where.push(`(
      LOWER(br.title) LIKE ?
      OR LOWER(br.author) LIKE ?
      OR LOWER(br.genre_name) LIKE ?
      OR LOWER(u.full_name) LIKE ?
      OR LOWER(u.username) LIKE ?
    )`);
    params.push(like, like, like, like, like);
  }

  const requests = db
    .prepare(`
      SELECT br.*, u.full_name AS student_name, u.username AS student_username,
             u.email AS student_email, u.student_id AS student_school_id,
             b.title AS linked_book_title
      FROM book_requests br
      JOIN users u ON u.id = br.user_id
      LEFT JOIN books b ON b.id = br.linked_book_id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY
        CASE br.status
          WHEN 'pending' THEN 0
          WHEN 'under_review' THEN 1
          WHEN 'approved' THEN 2
          WHEN 'added_to_library' THEN 3
          ELSE 4
        END ASC,
        br.created_at DESC
    `)
    .all(...params);

  return Response.json({ requests });
}
