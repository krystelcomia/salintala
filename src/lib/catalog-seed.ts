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

export async function seedVerifiedBooks(runner: DbRunner): Promise<void> {
  const existingCountRow = await runner.get<{ count: number }>("SELECT COUNT(*) AS count FROM books");
  if ((existingCountRow?.count ?? 0) > 0) return;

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

    const res = await runner.run(
      `INSERT INTO books (
        title, slug, author, description, synopsis, keywords, genre_id, cover_url,
        publication_year, language, reading_type, publication_status, is_featured,
        estimated_reading_minutes, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?)
      ON CONFLICT(slug) DO NOTHING`,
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

    const bookId = res.lastInsertRowid;
    if (!bookId) continue;

    await runner.run(
      `INSERT INTO book_sources (
        book_id, source_name, source_url, reading_url, copyright_status, license_info,
        availability_type, is_verified, verified_at, external_identifier
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
      ON CONFLICT(book_id) DO NOTHING`,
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

    for (const ch of b.chapters || []) {
      const wc = ch.content.split(/\s+/).filter(Boolean).length;
      const mins = Math.max(2, Math.round(wc / 180));
      await runner.run(
        `INSERT INTO book_chapters (book_id, chapter_number, title, content, word_count, estimated_minutes)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(book_id, chapter_number) DO NOTHING`,
        [bookId, ch.chapterNumber, ch.title, ch.content, wc, mins]
      );
    }
  }
}
