import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    const db = getDb();
    const { searchParams } = new URL(request.url);

    const q = sanitizeSingleLine(searchParams.get("q") || "", 120).toLowerCase();
    const genre = sanitizeSingleLine(searchParams.get("genre") || "all", 80);
    const sort = sanitizeSingleLine(searchParams.get("sort") || "popular", 40);
    const readingType = sanitizeSingleLine(searchParams.get("readingType") || "all", 30);
    const statusParam = sanitizeSingleLine(searchParams.get("status") || "published", 30);
    const featured = searchParams.get("featured");

    const whereClauses: string[] = [];
    const params: Array<string | number> = [];

    if (user?.role === "admin" && statusParam !== "published") {
      if (statusParam !== "all") {
        whereClauses.push("b.publication_status = ?");
        params.push(statusParam);
      }
    } else {
      whereClauses.push("b.publication_status = 'published'");
    }

    if (genre && genre !== "all") {
      whereClauses.push("(g.slug = ? OR LOWER(g.name) = LOWER(?))");
      params.push(genre, genre);
    }

    if (readingType && readingType !== "all") {
      whereClauses.push("b.reading_type = ?");
      params.push(readingType);
    }

    if (featured === "1" || featured === "true") {
      whereClauses.push("b.is_featured = 1");
    }

    if (q) {
      const like = `%${q}%`;
      whereClauses.push(`(
        LOWER(b.title) LIKE ?
        OR LOWER(b.author) LIKE ?
        OR LOWER(g.name) LIKE ?
        OR LOWER(b.keywords) LIKE ?
        OR LOWER(b.description) LIKE ?
        OR LOWER(b.synopsis) LIKE ?
      )`);
      params.push(like, like, like, like, like, like);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    let orderBySql = "readers_count DESC, avg_rating DESC, b.total_views DESC, b.created_at DESC";
    switch (sort) {
      case "recent":
        orderBySql = "b.created_at DESC, b.id DESC";
        break;
      case "highest_rated":
        orderBySql = "avg_rating DESC, review_count DESC, readers_count DESC";
        break;
      case "alphabetical":
        orderBySql = "b.title COLLATE NOCASE ASC";
        break;
      case "most_read":
        orderBySql = "sessions_count DESC, readers_count DESC, b.total_views DESC";
        break;
      case "popular":
      default:
        orderBySql = "readers_count DESC, b.total_views DESC, avg_rating DESC, b.id DESC";
        break;
    }

    const userId = user?.id ?? -1;

    const sql = `
      SELECT
        b.id,
        b.title,
        b.slug,
        b.author,
        b.description,
        b.synopsis,
        b.keywords,
        b.cover_url,
        b.publication_year,
        b.language,
        b.reading_type,
        b.publication_status,
        b.is_featured,
        b.estimated_reading_minutes,
        b.total_views,
        b.created_at,
        g.id AS genre_id,
        g.slug AS genre_slug,
        g.name AS genre_name,
        bs.source_name,
        bs.source_url,
        bs.reading_url,
        bs.copyright_status,
        bs.license_info,
        bs.availability_type,
        bs.is_verified,
        COALESCE(rev.avg_rating, 0) AS avg_rating,
        COALESCE(rev.review_count, 0) AS review_count,
        COALESCE(prog.readers_count, 0) AS readers_count,
        COALESCE(sess.sessions_count, 0) AS sessions_count,
        COALESCE(chap.chapter_count, 0) AS chapter_count,
        up.status AS user_reading_status,
        COALESCE(up.progress_percent, 0) AS user_progress_percent,
        COALESCE(up.is_favorite, 0) AS user_is_favorite,
        COALESCE(up.current_chapter_number, 1) AS user_current_chapter,
        up.last_position_label AS user_last_position_label
      FROM books b
      JOIN genres g ON g.id = b.genre_id
      LEFT JOIN book_sources bs ON bs.book_id = b.id
      LEFT JOIN (
        SELECT book_id, ROUND(AVG(rating), 2) AS avg_rating, COUNT(*) AS review_count
        FROM book_reviews
        WHERE is_hidden = 0
        GROUP BY book_id
      ) rev ON rev.book_id = b.id
      LEFT JOIN (
        SELECT book_id, COUNT(*) AS readers_count
        FROM reading_progress
        WHERE status IN ('reading', 'completed')
        GROUP BY book_id
      ) prog ON prog.book_id = b.id
      LEFT JOIN (
        SELECT book_id, COUNT(*) AS sessions_count
        FROM reading_sessions
        GROUP BY book_id
      ) sess ON sess.book_id = b.id
      LEFT JOIN (
        SELECT book_id, COUNT(*) AS chapter_count
        FROM book_chapters
        GROUP BY book_id
      ) chap ON chap.book_id = b.id
      LEFT JOIN reading_progress up ON up.book_id = b.id AND up.user_id = ?
      ${whereSql}
      ORDER BY ${orderBySql}
    `;

    const books = db.prepare(sql).all(userId, ...params);
    return Response.json({ books });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to fetch books." },
      { status: 500 }
    );
  }
}
