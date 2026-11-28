import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const escape = (val: unknown) => {
    const s = val === null || val === undefined ? "" : String(val);
    if (s.includes('"') || s.includes(",") || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = [headers.join(",")];
  for (const r of rows) {
    lines.push(headers.map((h) => escape(r[h])).join(","));
  }
  return lines.join("\n");
}

export async function GET(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const db = getDb();
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "books";
  const format = searchParams.get("format") || "json";

  let rows: Array<Record<string, unknown>> = [];

  if (type === "students") {
    rows = db
      .prepare(`
        SELECT u.id, u.full_name, u.student_id, u.email, u.username, u.status, u.created_at, u.last_login_at,
               COALESCE((SELECT COUNT(*) FROM reading_progress rp WHERE rp.user_id = u.id AND rp.status = 'reading'), 0) AS currently_reading,
               COALESCE((SELECT COUNT(*) FROM reading_progress rp WHERE rp.user_id = u.id AND rp.status = 'completed'), 0) AS completed_books,
               COALESCE((SELECT SUM(total_reading_seconds) FROM reading_progress rp WHERE rp.user_id = u.id), 0) AS total_reading_seconds
        FROM users u WHERE u.role = 'student' ORDER BY u.created_at DESC
      `)
      .all() as Array<Record<string, unknown>>;
  } else if (type === "activity") {
    rows = db
      .prepare(`
        SELECT u.full_name AS student_name, u.student_id, b.title AS book_title, g.name AS genre,
               rp.status, rp.progress_percent, rp.total_reading_seconds, rp.last_read_at, rp.completed_at
        FROM reading_progress rp
        JOIN users u ON u.id = rp.user_id
        JOIN books b ON b.id = rp.book_id
        JOIN genres g ON g.id = b.genre_id
        ORDER BY COALESCE(rp.last_read_at, rp.updated_at) DESC
      `)
      .all() as Array<Record<string, unknown>>;
  } else if (type === "requests") {
    rows = db
      .prepare(`
        SELECT br.id, br.title, br.author, br.genre_name, br.status, u.full_name AS student_name,
               br.admin_response, br.created_at, br.updated_at
        FROM book_requests br
        JOIN users u ON u.id = br.user_id
        ORDER BY br.created_at DESC
      `)
      .all() as Array<Record<string, unknown>>;
  } else {
    rows = db
      .prepare(`
        SELECT b.id, b.title, b.author, g.name AS genre, b.reading_type, b.publication_status,
               b.publication_year, b.total_views,
               COALESCE((SELECT COUNT(*) FROM reading_progress rp WHERE rp.book_id = b.id AND rp.status IN ('reading','completed')), 0) AS readers_started,
               COALESCE((SELECT COUNT(*) FROM reading_progress rp WHERE rp.book_id = b.id AND rp.status = 'completed'), 0) AS readers_completed,
               COALESCE((SELECT ROUND(AVG(rating), 2) FROM book_reviews r WHERE r.book_id = b.id AND r.is_hidden = 0), 0) AS avg_rating,
               bs.source_name, bs.copyright_status
        FROM books b
        JOIN genres g ON g.id = b.genre_id
        LEFT JOIN book_sources bs ON bs.book_id = b.id
        ORDER BY readers_started DESC, b.title ASC
      `)
      .all() as Array<Record<string, unknown>>;
  }

  if (format === "csv") {
    const csv = toCsv(rows);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="salintala-${type}-report.csv"`,
      },
    });
  }

  return Response.json({ type, rows });
}
