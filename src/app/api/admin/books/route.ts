import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/audit";
import { notifyAllActiveStudents, notifyUser } from "@/lib/notifications";
import { fetchAuthorizedPublicDomainChapters, splitTextIntoChapters } from "@/lib/discovery";
import { isValidCoverUrl, isValidHttpUrl, sanitizeSingleLine, sanitizeText, slugify } from "@/lib/sanitize";

export async function GET(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const db = getDb();
  const { searchParams } = new URL(request.url);
  const q = sanitizeSingleLine(searchParams.get("q") || "", 120).toLowerCase();
  const status = sanitizeSingleLine(searchParams.get("status") || "all", 30);

  const where: string[] = [];
  const params: Array<string | number> = [];

  if (status && status !== "all") {
    where.push("b.publication_status = ?");
    params.push(status);
  }
  if (q) {
    const like = `%${q}%`;
    where.push("(LOWER(b.title) LIKE ? OR LOWER(b.author) LIKE ? OR LOWER(g.name) LIKE ?)");
    params.push(like, like, like);
  }

  const books = db
    .prepare(`
      SELECT b.*, g.name AS genre_name, g.slug AS genre_slug,
             bs.source_name, bs.source_url, bs.reading_url, bs.copyright_status, bs.license_info, bs.availability_type, bs.is_verified,
             COALESCE((SELECT COUNT(*) FROM book_chapters bc WHERE bc.book_id = b.id), 0) AS chapter_count,
             COALESCE((SELECT COUNT(*) FROM reading_progress rp WHERE rp.book_id = b.id AND rp.status IN ('reading','completed')), 0) AS readers_count,
             COALESCE((SELECT COUNT(*) FROM reading_progress rp WHERE rp.book_id = b.id AND rp.status = 'completed'), 0) AS completed_count,
             COALESCE((SELECT ROUND(AVG(rating), 2) FROM book_reviews r WHERE r.book_id = b.id AND r.is_hidden = 0), 0) AS avg_rating,
             COALESCE((SELECT COUNT(*) FROM book_reviews r WHERE r.book_id = b.id AND r.is_hidden = 0), 0) AS review_count
      FROM books b
      JOIN genres g ON g.id = b.genre_id
      LEFT JOIN book_sources bs ON bs.book_id = b.id
      ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
      ORDER BY b.updated_at DESC, b.id DESC
    `)
    .all(...params);

  return Response.json({ books });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const title = sanitizeSingleLine(body.title, 200);
    const author = sanitizeSingleLine(body.author, 180);
    const description = sanitizeText(body.description, 600);
    const synopsis = sanitizeText(body.synopsis || body.description, 3000);
    const keywords = sanitizeSingleLine(body.keywords || "", 300);
    const genreSlugOrId = body.genreId || body.genreSlug;
    const coverUrl = sanitizeSingleLine(body.coverUrl || "", 500);
    const publicationYear = body.publicationYear ? Number.parseInt(String(body.publicationYear), 10) : null;
    const language = sanitizeSingleLine(body.language || "Tagalog / Filipino", 80);
    const readingType =
      body.readingType === "hosted" || body.readingType === "external" || body.readingType === "preview"
        ? body.readingType
        : "hosted";
    const publicationStatus =
      body.publicationStatus === "published" || body.publicationStatus === "draft" || body.publicationStatus === "archived"
        ? body.publicationStatus
        : "published";
    const isFeatured = Boolean(body.isFeatured);

    const sourceName = sanitizeSingleLine(body.sourceName || "SalinTala Direct / Verified Archive", 120);
    const sourceUrl = sanitizeSingleLine(body.sourceUrl || "", 500);
    const readingUrl = sanitizeSingleLine(body.readingUrl || sourceUrl, 500);
    const copyrightStatus = sanitizeSingleLine(body.copyrightStatus || "Public Domain / Authorized", 180);
    const licenseInfo = sanitizeSingleLine(body.licenseInfo || "Verified Open / Authorized Reading", 240);
    const availabilityType =
      body.availabilityType === "full-text" ||
      body.availabilityType === "preview" ||
      body.availabilityType === "external-link"
        ? body.availabilityType
        : readingType === "hosted"
          ? "full-text"
          : readingType === "preview"
            ? "preview"
            : "external-link";
    const externalIdentifier = sanitizeSingleLine(body.externalIdentifier || "", 150);
    const isVerified = Boolean(body.isVerified);
    const autoFetchPublicDomain = Boolean(body.autoFetchPublicDomain);
    const linkedRequestId = body.linkedRequestId ? Number.parseInt(String(body.linkedRequestId), 10) : null;

    if (!title || !author || !description) {
      return Response.json({ error: "Title, author, and description are required." }, { status: 400 });
    }
    if (coverUrl && !isValidCoverUrl(coverUrl)) {
      return Response.json({ error: "Cover URL must be a valid http(s) URL or uploaded cover path." }, { status: 400 });
    }
    if ((readingType === "external" || readingType === "preview") && !isValidHttpUrl(readingUrl)) {
      return Response.json(
        { error: "External and preview books require a valid http:// or https:// reading URL." },
        { status: 400 }
      );
    }

    const db = getDb();
    const genreRow = db
      .prepare("SELECT id, name, slug FROM genres WHERE id = ? OR slug = ? OR LOWER(name) = LOWER(?) LIMIT 1")
      .get(
        Number(genreSlugOrId) || -1,
        String(genreSlugOrId || ""),
        String(genreSlugOrId || "")
      ) as { id: number; name: string; slug: string } | undefined;

    if (!genreRow) {
      return Response.json({ error: "Please select a valid genre category." }, { status: 400 });
    }

    // Prepare chapters
    let chaptersToInsert: Array<{ chapterNumber: number; title: string; content: string }> = [];
    if (readingType === "hosted") {
      if (Array.isArray(body.chapters) && body.chapters.length > 0) {
        chaptersToInsert = body.chapters
          .map((c: unknown, idx: number) => {
            const obj = c as { title?: string; content?: string };
            return {
              chapterNumber: idx + 1,
              title: sanitizeSingleLine(obj.title || `Kabanata ${idx + 1}`, 150),
              content: sanitizeText(obj.content || "", 60000),
            };
          })
          .filter((c) => c.content.length > 20);
      } else if (typeof body.rawContent === "string" && body.rawContent.trim().length > 40) {
        chaptersToInsert = splitTextIntoChapters(body.rawContent, title);
      } else if (autoFetchPublicDomain && externalIdentifier) {
        chaptersToInsert = await fetchAuthorizedPublicDomainChapters({
          sourceName,
          externalId: externalIdentifier,
          readingUrl,
          title,
        });
      }

      if (chaptersToInsert.length === 0) {
        return Response.json(
          {
            error:
              "Hosted books require authorized chapter content (or switch Reading Type to External Link / Preview if full text cannot be hosted).",
          },
          { status: 400 }
        );
      }
    }

    const baseSlug = slugify(title);
    const existingSlug = db.prepare("SELECT id FROM books WHERE slug = ?").get(baseSlug);
    const finalSlug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const totalWords = chaptersToInsert.reduce(
      (sum, c) => sum + c.content.split(/\s+/).filter(Boolean).length,
      0
    );
    const estMinutes = Math.max(5, Math.round(totalWords / 180) || 15);
    const resolvedCover = coverUrl || "https://archive.org/services/img/nolimetangere20228gut";

    let bookId = 0;
    db.exec("BEGIN");
    try {
      const bookRes = db
        .prepare(`
          INSERT INTO books (
            title, slug, author, description, synopsis, keywords, genre_id, cover_url,
            publication_year, language, reading_type, publication_status, is_featured,
            estimated_reading_minutes, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          title,
          finalSlug,
          author,
          description,
          synopsis,
          keywords,
          genreRow.id,
          resolvedCover,
          publicationYear && !Number.isNaN(publicationYear) ? publicationYear : null,
          language,
          readingType,
          publicationStatus,
          isFeatured ? 1 : 0,
          estMinutes,
          auth.user.id
        );

      bookId = Number(bookRes.lastInsertRowid);

      db.prepare(`
        INSERT INTO book_sources (
          book_id, source_name, source_url, reading_url, copyright_status, license_info,
          availability_type, is_verified, verified_at, external_identifier
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END, ?)
      `).run(
        bookId,
        sourceName,
        sourceUrl || readingUrl || "https://salintala.local",
        readingUrl || sourceUrl || "https://salintala.local",
        copyrightStatus,
        licenseInfo,
        availabilityType,
        isVerified ? 1 : 0,
        isVerified ? 1 : 0,
        externalIdentifier
      );

      const insertChapter = db.prepare(`
        INSERT INTO book_chapters (book_id, chapter_number, title, content, word_count, estimated_minutes)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const ch of chaptersToInsert) {
        const wc = ch.content.split(/\s+/).filter(Boolean).length;
        const mins = Math.max(2, Math.round(wc / 180));
        insertChapter.run(bookId, ch.chapterNumber, ch.title, ch.content, wc, mins);
      }

      if (linkedRequestId && !Number.isNaN(linkedRequestId)) {
        const reqRow = db
          .prepare("SELECT id, user_id, title FROM book_requests WHERE id = ?")
          .get(linkedRequestId) as { id: number; user_id: number; title: string } | undefined;

        if (reqRow) {
          db.prepare(`
            UPDATE book_requests
            SET status = 'added_to_library',
                linked_book_id = ?,
                reviewed_by = ?,
                admin_response = CASE WHEN admin_response = '' THEN ? ELSE admin_response END,
                updated_at = datetime('now')
            WHERE id = ?
          `).run(
            bookId,
            auth.user.id,
            `Verified and added to SalinTala Library as "${title}".`,
            linkedRequestId
          );

          notifyUser({
            userId: reqRow.user_id,
            type: "request_fulfilled",
            title: "Requested Book Added to SalinTala!",
            message: `Your requested book "${reqRow.title}" is now available in the SalinTala library.`,
            linkUrl: `/books/${bookId}`,
          });
        }
      }

      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }

    logAdminAction({
      adminId: auth.user.id,
      action: "book_created",
      targetType: "book",
      targetId: bookId,
      details: `Added "${title}" (${readingType}, ${publicationStatus}) with ${chaptersToInsert.length} chapters`,
    });

    if (publicationStatus === "published") {
      notifyAllActiveStudents({
        type: "new_book",
        title: "Bagong Aklat sa SalinTala",
        message: `"${title}" ni ${author} (${genreRow.name}) ay mababsa na ngayon sa SalinTala.`,
        linkUrl: `/books/${bookId}`,
      });
    }

    const created = db
      .prepare("SELECT * FROM books WHERE id = ?")
      .get(bookId);

    return Response.json({ book: created, chaptersCount: chaptersToInsert.length }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to create book." },
      { status: 500 }
    );
  }
}
