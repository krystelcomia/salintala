import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/audit";
import { notifyAllActiveStudents } from "@/lib/notifications";
import { isValidCoverUrl, isValidHttpUrl, sanitizeSingleLine, sanitizeText } from "@/lib/sanitize";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const bookId = Number.parseInt(id, 10);
  if (Number.isNaN(bookId)) {
    return Response.json({ error: "Invalid book ID." }, { status: 400 });
  }

  const db = getDb();
  const book = db
    .prepare(`
      SELECT b.*, g.slug AS genre_slug, g.name AS genre_name,
             bs.source_name, bs.source_url, bs.reading_url, bs.copyright_status,
             bs.license_info, bs.availability_type, bs.is_verified, bs.external_identifier
      FROM books b
      JOIN genres g ON g.id = b.genre_id
      LEFT JOIN book_sources bs ON bs.book_id = b.id
      WHERE b.id = ?
    `)
    .get(bookId);

  if (!book) {
    return Response.json({ error: "Book not found." }, { status: 404 });
  }

  const chapters = db
    .prepare("SELECT * FROM book_chapters WHERE book_id = ? ORDER BY chapter_number ASC")
    .all(bookId);

  return Response.json({ book, chapters });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const bookId = Number.parseInt(id, 10);
  if (Number.isNaN(bookId)) {
    return Response.json({ error: "Invalid book ID." }, { status: 400 });
  }

  const db = getDb();
  const existing = db.prepare("SELECT * FROM books WHERE id = ?").get(bookId) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    return Response.json({ error: "Book not found." }, { status: 404 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const title = body.title !== undefined ? sanitizeSingleLine(body.title, 200) : String(existing.title);
  const author = body.author !== undefined ? sanitizeSingleLine(body.author, 180) : String(existing.author);
  const description =
    body.description !== undefined ? sanitizeText(body.description, 600) : String(existing.description);
  const synopsis =
    body.synopsis !== undefined ? sanitizeText(body.synopsis, 3000) : String(existing.synopsis);
  const keywords =
    body.keywords !== undefined ? sanitizeSingleLine(body.keywords, 300) : String(existing.keywords || "");
  const coverUrl =
    body.coverUrl !== undefined ? sanitizeSingleLine(body.coverUrl, 500) : String(existing.cover_url);
  const language =
    body.language !== undefined ? sanitizeSingleLine(body.language, 80) : String(existing.language);
  const publicationYear =
    body.publicationYear !== undefined
      ? body.publicationYear
        ? Number.parseInt(String(body.publicationYear), 10)
        : null
      : (existing.publication_year as number | null);
  const publicationStatus =
    body.publicationStatus === "published" ||
    body.publicationStatus === "draft" ||
    body.publicationStatus === "archived"
      ? body.publicationStatus
      : String(existing.publication_status);
  const readingType =
    body.readingType === "hosted" || body.readingType === "external" || body.readingType === "preview"
      ? body.readingType
      : String(existing.reading_type);
  const isFeatured =
    body.isFeatured !== undefined ? (body.isFeatured ? 1 : 0) : Number(existing.is_featured);

  if (!isValidCoverUrl(coverUrl)) {
    return Response.json({ error: "Invalid cover URL." }, { status: 400 });
  }

  let genreId = Number(existing.genre_id);
  if (body.genreId || body.genreSlug) {
    const g = db
      .prepare("SELECT id FROM genres WHERE id = ? OR slug = ? LIMIT 1")
      .get(Number(body.genreId) || -1, String(body.genreSlug || "")) as { id: number } | undefined;
    if (g) genreId = g.id;
  }

  db.prepare(`
    UPDATE books
    SET title = ?, author = ?, description = ?, synopsis = ?, keywords = ?,
        genre_id = ?, cover_url = ?, publication_year = ?, language = ?,
        reading_type = ?, publication_status = ?, is_featured = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    title,
    author,
    description,
    synopsis,
    keywords,
    genreId,
    coverUrl,
    publicationYear,
    language,
    readingType,
    publicationStatus,
    isFeatured,
    bookId
  );

  if (body.readingUrl || body.sourceUrl || body.copyrightStatus || body.licenseInfo) {
    const readingUrl = sanitizeSingleLine(body.readingUrl || body.sourceUrl || "", 500);
    const sourceUrl = sanitizeSingleLine(body.sourceUrl || readingUrl || "", 500);
    if (readingUrl && !isValidHttpUrl(readingUrl)) {
      return Response.json({ error: "Reading URL must be valid http(s)." }, { status: 400 });
    }
    db.prepare(`
      UPDATE book_sources
      SET source_name = COALESCE(?, source_name),
          source_url = CASE WHEN ? != '' THEN ? ELSE source_url END,
          reading_url = CASE WHEN ? != '' THEN ? ELSE reading_url END,
          copyright_status = COALESCE(?, copyright_status),
          license_info = COALESCE(?, license_info)
      WHERE book_id = ?
    `).run(
      body.sourceName ? sanitizeSingleLine(body.sourceName, 120) : null,
      sourceUrl,
      sourceUrl,
      readingUrl,
      readingUrl,
      body.copyrightStatus ? sanitizeSingleLine(body.copyrightStatus, 180) : null,
      body.licenseInfo ? sanitizeSingleLine(body.licenseInfo, 240) : null,
      bookId
    );
  }

  if (Array.isArray(body.chapters)) {
    db.prepare("DELETE FROM book_chapters WHERE book_id = ?").run(bookId);
    const insertChap = db.prepare(`
      INSERT INTO book_chapters (book_id, chapter_number, title, content, word_count, estimated_minutes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    body.chapters.forEach((c: unknown, idx: number) => {
      const obj = c as { title?: string; content?: string };
      const content = sanitizeText(obj.content || "", 60000);
      if (content.length > 10) {
        const wc = content.split(/\s+/).filter(Boolean).length;
        insertChap.run(
          bookId,
          idx + 1,
          sanitizeSingleLine(obj.title || `Kabanata ${idx + 1}`, 150),
          content,
          wc,
          Math.max(2, Math.round(wc / 180))
        );
      }
    });
  }

  if (existing.publication_status !== "published" && publicationStatus === "published") {
    notifyAllActiveStudents({
      type: "new_book",
      title: "Bagong Aklat sa SalinTala",
      message: `"${title}" ni ${author} ay nailathala na at mababsa sa SalinTala.`,
      linkUrl: `/books/${bookId}`,
    });
  }

  logAdminAction({
    adminId: auth.user.id,
    action: "book_updated",
    targetType: "book",
    targetId: bookId,
    details: `Updated "${title}" (status: ${publicationStatus}, featured: ${Boolean(isFeatured)})`,
  });

  const updated = db.prepare("SELECT * FROM books WHERE id = ?").get(bookId);
  return Response.json({ book: updated });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const bookId = Number.parseInt(id, 10);
  if (Number.isNaN(bookId)) {
    return Response.json({ error: "Invalid book ID." }, { status: 400 });
  }

  const db = getDb();
  const existing = db.prepare("SELECT id, title FROM books WHERE id = ?").get(bookId) as
    | { id: number; title: string }
    | undefined;
  if (!existing) {
    return Response.json({ error: "Book not found." }, { status: 404 });
  }

  db.prepare("DELETE FROM books WHERE id = ?").run(bookId);

  logAdminAction({
    adminId: auth.user.id,
    action: "book_deleted",
    targetType: "book",
    targetId: bookId,
    details: `Deleted book "${existing.title}"`,
  });

  return Response.json({ ok: true });
}
