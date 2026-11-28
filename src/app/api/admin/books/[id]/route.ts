import { NextRequest } from "next/server";
import { dbAll, dbGet, dbRun, utcNow } from "@/lib/db";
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

  const book = await dbGet(
    `SELECT b.*, g.slug AS genre_slug, g.name AS genre_name,
            bs.source_name, bs.source_url, bs.reading_url, bs.copyright_status,
            bs.license_info, bs.availability_type, bs.is_verified, bs.external_identifier
     FROM books b
     JOIN genres g ON g.id = b.genre_id
     LEFT JOIN book_sources bs ON bs.book_id = b.id
     WHERE b.id = ?`,
    [bookId]
  );

  if (!book) {
    return Response.json({ error: "Book not found." }, { status: 404 });
  }

  const chapters = await dbAll(
    "SELECT * FROM book_chapters WHERE book_id = ? ORDER BY chapter_number ASC",
    [bookId]
  );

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

  const existing = await dbGet<Record<string, unknown>>("SELECT * FROM books WHERE id = ?", [bookId]);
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
    const g = await dbGet<{ id: number }>(
      "SELECT id FROM genres WHERE id = ? OR slug = ? LIMIT 1",
      [Number(body.genreId) || -1, String(body.genreSlug || "")]
    );
    if (g) genreId = g.id;
  }

  await dbRun(
    `UPDATE books
     SET title = ?, author = ?, description = ?, synopsis = ?, keywords = ?,
         genre_id = ?, cover_url = ?, publication_year = ?, language = ?,
         reading_type = ?, publication_status = ?, is_featured = ?, updated_at = ?
     WHERE id = ?`,
    [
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
      utcNow(),
      bookId,
    ]
  );

  if (body.readingUrl || body.sourceUrl || body.copyrightStatus || body.licenseInfo || body.sourceName) {
    const readingUrl = sanitizeSingleLine(body.readingUrl || body.sourceUrl || "", 500);
    const sourceUrl = sanitizeSingleLine(body.sourceUrl || readingUrl || "", 500);
    if (readingUrl && !isValidHttpUrl(readingUrl)) {
      return Response.json({ error: "Reading URL must be valid http(s)." }, { status: 400 });
    }
    const existingSource = await dbGet<{
      source_name: string;
      source_url: string;
      reading_url: string;
      copyright_status: string;
      license_info: string;
    }>("SELECT * FROM book_sources WHERE book_id = ?", [bookId]);

    if (existingSource) {
      await dbRun(
        `UPDATE book_sources
         SET source_name = ?, source_url = ?, reading_url = ?, copyright_status = ?, license_info = ?
         WHERE book_id = ?`,
        [
          body.sourceName ? sanitizeSingleLine(body.sourceName, 120) : existingSource.source_name,
          sourceUrl || existingSource.source_url,
          readingUrl || existingSource.reading_url,
          body.copyrightStatus
            ? sanitizeSingleLine(body.copyrightStatus, 180)
            : existingSource.copyright_status,
          body.licenseInfo ? sanitizeSingleLine(body.licenseInfo, 240) : existingSource.license_info,
          bookId,
        ]
      );
    }
  }

  if (Array.isArray(body.chapters)) {
    await dbRun("DELETE FROM book_chapters WHERE book_id = ?", [bookId]);
    for (let idx = 0; idx < body.chapters.length; idx++) {
      const obj = body.chapters[idx] as { title?: string; content?: string };
      const content = sanitizeText(obj.content || "", 60000);
      if (content.length > 10) {
        const wc = content.split(/\s+/).filter(Boolean).length;
        await dbRun(
          `INSERT INTO book_chapters (book_id, chapter_number, title, content, word_count, estimated_minutes)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            bookId,
            idx + 1,
            sanitizeSingleLine(obj.title || `Kabanata ${idx + 1}`, 150),
            content,
            wc,
            Math.max(2, Math.round(wc / 180)),
          ]
        );
      }
    }
  }

  if (existing.publication_status !== "published" && publicationStatus === "published") {
    await notifyAllActiveStudents({
      type: "new_book",
      title: "Bagong Aklat sa SalinTala",
      message: `"${title}" ni ${author} ay nailathala na at mababasa sa SalinTala.`,
      linkUrl: `/books/${bookId}`,
    });
  }

  await logAdminAction({
    adminId: auth.user.id,
    action: "book_updated",
    targetType: "book",
    targetId: bookId,
    details: `Updated "${title}" (status: ${publicationStatus}, featured: ${Boolean(isFeatured)})`,
  });

  const updated = await dbGet("SELECT * FROM books WHERE id = ?", [bookId]);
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

  const existing = await dbGet<{ id: number; title: string }>(
    "SELECT id, title FROM books WHERE id = ?",
    [bookId]
  );
  if (!existing) {
    return Response.json({ error: "Book not found." }, { status: 404 });
  }

  await dbRun("DELETE FROM books WHERE id = ?", [bookId]);

  await logAdminAction({
    adminId: auth.user.id,
    action: "book_deleted",
    targetType: "book",
    targetId: bookId,
    details: `Deleted book "${existing.title}"`,
  });

  return Response.json({ ok: true });
}
