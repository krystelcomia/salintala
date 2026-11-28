import { NextRequest } from "next/server";
import { dbAll, dbGet, dbTransaction, utcNow } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/audit";
import { notifyAllActiveStudents, notifyUser } from "@/lib/notifications";
import { fetchAuthorizedPublicDomainChapters, splitTextIntoChapters } from "@/lib/discovery";
import { isValidCoverUrl, isValidHttpUrl, sanitizeSingleLine, sanitizeText, slugify } from "@/lib/sanitize";

export async function GET(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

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

  const books = await dbAll(
    `SELECT b.*, g.name AS genre_name, g.slug AS genre_slug,
            bs.source_name, bs.source_url, bs.reading_url, bs.copyright_status, bs.license_info, bs.availability_type, bs.is_verified,
            COALESCE((SELECT COUNT(*) FROM book_chapters bc WHERE bc.book_id = b.id), 0) AS chapter_count,
            COALESCE((SELECT COUNT(*) FROM reading_progress rp WHERE rp.book_id = b.id AND rp.status IN ('reading','completed')), 0) AS readers_count,
            COALESCE((SELECT COUNT(*) FROM reading_progress rp WHERE rp.book_id = b.id AND rp.status = 'completed'), 0) AS completed_count,
            COALESCE((SELECT ROUND(CAST(AVG(rating) AS NUMERIC), 2) FROM book_reviews r WHERE r.book_id = b.id AND r.is_hidden = 0), 0) AS avg_rating,
            COALESCE((SELECT COUNT(*) FROM book_reviews r WHERE r.book_id = b.id AND r.is_hidden = 0), 0) AS review_count
     FROM books b
     JOIN genres g ON g.id = b.genre_id
     LEFT JOIN book_sources bs ON bs.book_id = b.id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY b.updated_at DESC, b.id DESC`,
    params
  );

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
      return Response.json({ error: "Kinakailangan ang pamagat, may-akda, at paglalarawan." }, { status: 400 });
    }
    if (coverUrl && !isValidCoverUrl(coverUrl)) {
      return Response.json({ error: "Ang URL ng pabalat ay dapat wastong http(s) URL o nakaupload na landas." }, { status: 400 });
    }
    if ((readingType === "external" || readingType === "preview") && !isValidHttpUrl(readingUrl)) {
      return Response.json(
        { error: "Ang mga panlabas at pagsulyap na aklat ay nangangailangan ng wastong http:// o https:// na URL." },
        { status: 400 }
      );
    }

    const genreRow = await dbGet<{ id: number; name: string; slug: string }>(
      "SELECT id, name, slug FROM genres WHERE id = ? OR slug = ? OR LOWER(name) = LOWER(?) LIMIT 1",
      [Number(genreSlugOrId) || -1, String(genreSlugOrId || ""), String(genreSlugOrId || "")]
    );

    if (!genreRow) {
      return Response.json({ error: "Pakipili ang wastong kategorya." }, { status: 400 });
    }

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
              "Ang mga nakahost na aklat ay nangangailangan ng awtorisadong nilalaman ng kabanata (o ilipat ang Uri sa Panlabas na Link / Pagsulyap kung hindi maiho-host ang buong teksto).",
          },
          { status: 400 }
        );
      }
    }

    const baseSlug = slugify(title);
    const existingSlug = await dbGet("SELECT id FROM books WHERE slug = ?", [baseSlug]);
    const finalSlug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const totalWords = chaptersToInsert.reduce(
      (sum, c) => sum + c.content.split(/\s+/).filter(Boolean).length,
      0
    );
    const estMinutes = Math.max(5, Math.round(totalWords / 180) || 15);
    const resolvedCover = coverUrl || "https://archive.org/services/img/socialcancer00rizaiala";
    const nowStr = utcNow();
    const verifiedAt = isVerified ? nowStr : null;

    let linkedUserNotification: { userId: number; reqTitle: string } | null = null;

    const bookId = await dbTransaction(async (tx) => {
      const bookRes = await tx.run(
        `INSERT INTO books (
           title, slug, author, description, synopsis, keywords, genre_id, cover_url,
           publication_year, language, reading_type, publication_status, is_featured,
           estimated_reading_minutes, created_by
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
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
          auth.user.id,
        ],
        { returningId: true }
      );

      const newId = bookRes.lastInsertRowid;

      await tx.run(
        `INSERT INTO book_sources (
           book_id, source_name, source_url, reading_url, copyright_status, license_info,
           availability_type, is_verified, verified_at, external_identifier
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newId,
          sourceName,
          sourceUrl || readingUrl || "https://salintala.local",
          readingUrl || sourceUrl || "https://salintala.local",
          copyrightStatus,
          licenseInfo,
          availabilityType,
          isVerified ? 1 : 0,
          verifiedAt,
          externalIdentifier,
        ]
      );

      for (const ch of chaptersToInsert) {
        const wc = ch.content.split(/\s+/).filter(Boolean).length;
        const mins = Math.max(2, Math.round(wc / 180));
        await tx.run(
          `INSERT INTO book_chapters (book_id, chapter_number, title, content, word_count, estimated_minutes)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [newId, ch.chapterNumber, ch.title, ch.content, wc, mins]
        );
      }

      if (linkedRequestId && !Number.isNaN(linkedRequestId)) {
        const reqRow = await tx.get<{ id: number; user_id: number; title: string; admin_response: string }>(
          "SELECT id, user_id, title, admin_response FROM book_requests WHERE id = ?",
          [linkedRequestId]
        );

        if (reqRow) {
          const nextResponse =
            reqRow.admin_response || `Verified and added to SalinTala Library as "${title}".`;
          await tx.run(
            `UPDATE book_requests
             SET status = 'added_to_library',
                 linked_book_id = ?,
                 reviewed_by = ?,
                 admin_response = ?,
                 updated_at = ?
             WHERE id = ?`,
            [newId, auth.user.id, nextResponse, nowStr, linkedRequestId]
          );
          linkedUserNotification = { userId: reqRow.user_id, reqTitle: reqRow.title };
        }
      }

      return newId;
    });

    if (linkedUserNotification) {
      const notifTarget = linkedUserNotification as { userId: number; reqTitle: string };
      await notifyUser({
        userId: notifTarget.userId,
        type: "request_fulfilled",
        title: "Idinagdag sa SalinTala ang Hiniling na Aklat!",
        message: `Ang iyong hiniling na aklat na "${notifTarget.reqTitle}" ay mababasa na ngayon sa aklatan ng SalinTala.`,
        linkUrl: `/books/${bookId}`,
      });
    }

    await logAdminAction({
      adminId: auth.user.id,
      action: "book_created",
      targetType: "book",
      targetId: bookId,
      details: `Added "${title}" (${readingType}, ${publicationStatus}) with ${chaptersToInsert.length} chapters`,
    });

    if (publicationStatus === "published") {
      await notifyAllActiveStudents({
        type: "new_book",
        title: "Bagong Aklat sa SalinTala",
        message: `"${title}" ni ${author} (${genreRow.name}) ay mababasa na ngayon sa SalinTala.`,
        linkUrl: `/books/${bookId}`,
      });
    }

    const created = await dbGet("SELECT * FROM books WHERE id = ?", [bookId]);
    return Response.json({ book: created, chaptersCount: chaptersToInsert.length }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to create book." },
      { status: 500 }
    );
  }
}
