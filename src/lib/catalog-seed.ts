import verifiedBooksData from "@/data/verified-books.json";
import { utcNow, type DbRunner } from "./db";

interface VerifiedBookSeed {
  title: string;
  slug: string;
  author: string;
  genreSlug: string;
  description: string;
  synopsis: string;
  keywords: string;
  coverUrl: string;
  publicationYear: number | null;
  language: string;
  readingType: "hosted" | "external" | "preview";
  isFeatured: boolean;
  sourceName: string;
  sourceUrl: string;
  readingUrl: string;
  copyrightStatus: string;
  licenseInfo: string;
  availabilityType: "full-text" | "preview" | "external-link";
  externalIdentifier: string;
  chapters: Array<{
    chapterNumber: number;
    title: string;
    content: string;
  }>;
}

export const CATALOG_REVISION = "2026-11-29-tagalog-v2";

export async function seedVerifiedBooks(runner: DbRunner): Promise<void> {
  const existingCountRow = await runner.get<{ count: number }>("SELECT COUNT(*) AS count FROM books");
  const revisionRow = await runner.get<{ value: string }>(
    "SELECT value FROM app_meta WHERE key = ?",
    ["catalog_revision"]
  );
  if ((existingCountRow?.count ?? 0) > 0 && revisionRow?.value === CATALOG_REVISION) {
    return;
  }

  const books = verifiedBooksData as VerifiedBookSeed[];
  const adminRow = await runner.get<{ id: number }>(
    "SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1"
  );
  const adminId = adminRow?.id ?? null;

  const genreRows = await runner.all<{ id: number; slug: string }>("SELECT id, slug FROM genres");
  const genreBySlug = new Map(genreRows.map((g) => [g.slug, g.id]));
  const fallbackGenreId = genreBySlug.get("klasikong-panitikan") ?? genreRows[0]?.id ?? 1;
  const nowStr = utcNow();

  for (const b of books) {
    const genreId = genreBySlug.get(b.genreSlug) ?? fallbackGenreId;
    const totalWords = (b.chapters || []).reduce(
      (acc, ch) => acc + ch.content.split(/\s+/).filter(Boolean).length,
      0
    );
    const estMinutes = b.readingType === "hosted" ? Math.max(5, Math.round(totalWords / 180)) : 20;

    const existingBook = await runner.get<{ id: number }>(
      "SELECT id FROM books WHERE slug = ?",
      [b.slug]
    );

    let bookId = existingBook?.id ?? 0;

    if (bookId > 0) {
      await runner.run(
        `UPDATE books SET
          title = ?,
          author = ?,
          description = ?,
          synopsis = ?,
          keywords = ?,
          genre_id = ?,
          cover_url = ?,
          publication_year = ?,
          language = ?,
          reading_type = ?,
          is_featured = ?,
          estimated_reading_minutes = ?,
          updated_at = ?
         WHERE id = ?`,
        [
          b.title,
          b.author,
          b.description,
          b.synopsis,
          b.keywords,
          genreId,
          b.coverUrl,
          b.publicationYear,
          b.language,
          b.readingType,
          b.isFeatured ? 1 : 0,
          estMinutes,
          nowStr,
          bookId,
        ]
      );
    } else {
      const res = await runner.run(
        `INSERT INTO books (
          title, slug, author, description, synopsis, keywords, genre_id, cover_url,
          publication_year, language, reading_type, publication_status, is_featured,
          estimated_reading_minutes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?)
        ON CONFLICT(slug) DO UPDATE SET
          title = excluded.title,
          author = excluded.author,
          description = excluded.description,
          synopsis = excluded.synopsis,
          keywords = excluded.keywords,
          genre_id = excluded.genre_id,
          cover_url = excluded.cover_url,
          publication_year = excluded.publication_year,
          language = excluded.language,
          reading_type = excluded.reading_type,
          is_featured = excluded.is_featured,
          estimated_reading_minutes = excluded.estimated_reading_minutes,
          updated_at = excluded.updated_at`,
        [
          b.title,
          b.slug,
          b.author,
          b.description,
          b.synopsis,
          b.keywords,
          genreId,
          b.coverUrl,
          b.publicationYear,
          b.language,
          b.readingType,
          b.isFeatured ? 1 : 0,
          estMinutes,
          adminId,
        ],
        { returningId: true }
      );
      bookId = res.lastInsertRowid;
      if (!bookId) {
        const fetched = await runner.get<{ id: number }>(
          "SELECT id FROM books WHERE slug = ?",
          [b.slug]
        );
        bookId = fetched?.id ?? 0;
      }
    }

    if (!bookId) continue;

    await runner.run(
      `INSERT INTO book_sources (
        book_id, source_name, source_url, reading_url, copyright_status, license_info,
        availability_type, is_verified, verified_at, external_identifier
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
      ON CONFLICT(book_id) DO UPDATE SET
        source_name = excluded.source_name,
        source_url = excluded.source_url,
        reading_url = excluded.reading_url,
        copyright_status = excluded.copyright_status,
        license_info = excluded.license_info,
        availability_type = excluded.availability_type,
        verified_at = excluded.verified_at,
        external_identifier = excluded.external_identifier`,
      [
        bookId,
        b.sourceName,
        b.sourceUrl,
        b.readingUrl,
        b.copyrightStatus,
        b.licenseInfo,
        b.availabilityType,
        nowStr,
        b.externalIdentifier,
      ]
    );

    const chapters = b.chapters || [];
    for (const ch of chapters) {
      const wc = ch.content.split(/\s+/).filter(Boolean).length;
      const mins = Math.max(2, Math.round(wc / 180));
      await runner.run(
        `INSERT INTO book_chapters (book_id, chapter_number, title, content, word_count, estimated_minutes)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(book_id, chapter_number) DO UPDATE SET
           title = excluded.title,
           content = excluded.content,
           word_count = excluded.word_count,
           estimated_minutes = excluded.estimated_minutes`,
        [bookId, ch.chapterNumber, ch.title, ch.content, wc, mins]
      );
    }

    const maxChapter = chapters.reduce((max, c) => Math.max(max, c.chapterNumber), 0);
    await runner.run(
      "DELETE FROM book_chapters WHERE book_id = ? AND chapter_number > ?",
      [bookId, maxChapter]
    );
  }

  await runner.run(
    `INSERT INTO app_meta (key, value)
     VALUES ('catalog_revision', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [CATALOG_REVISION]
  );
}
