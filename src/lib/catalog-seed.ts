import fs from "node:fs";
import path from "node:path";
import type { SQLiteDB } from "./db";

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

export function seedVerifiedBooks(db: SQLiteDB): void {
  const existingCount = (db.prepare("SELECT COUNT(*) AS count FROM books").get() as { count: number }).count;
  if (existingCount > 0) return;

  const jsonPath = path.join(process.cwd(), "src", "data", "verified-books.json");
  if (!fs.existsSync(jsonPath)) return;

  const raw = fs.readFileSync(jsonPath, "utf8");
  const books = JSON.parse(raw) as VerifiedBookSeed[];

  const adminRow = db.prepare("SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1").get() as
    | { id: number }
    | undefined;
  const adminId = adminRow?.id ?? null;

  const getGenreId = db.prepare("SELECT id FROM genres WHERE slug = ? LIMIT 1");
  const fallbackGenre = db.prepare("SELECT id FROM genres WHERE slug = 'klasikong-panitikan' LIMIT 1").get() as {
    id: number;
  };

  const insertBook = db.prepare(`
    INSERT INTO books (
      title, slug, author, description, synopsis, keywords, genre_id, cover_url,
      publication_year, language, reading_type, publication_status, is_featured,
      estimated_reading_minutes, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?)
  `);

  const insertSource = db.prepare(`
    INSERT INTO book_sources (
      book_id, source_name, source_url, reading_url, copyright_status, license_info,
      availability_type, is_verified, verified_at, external_identifier
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, datetime('now'), ?)
  `);

  const insertChapter = db.prepare(`
    INSERT INTO book_chapters (book_id, chapter_number, title, content, word_count, estimated_minutes)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  db.exec("BEGIN");
  try {
    for (const b of books) {
      const genreRow = getGenreId.get(b.genreSlug) as { id: number } | undefined;
      const genreId = genreRow?.id ?? fallbackGenre.id;
      const totalWords = (b.chapters || []).reduce(
        (acc, ch) => acc + ch.content.split(/\s+/).filter(Boolean).length,
        0
      );
      const estMinutes = b.readingType === "hosted" ? Math.max(5, Math.round(totalWords / 180)) : 20;

      const res = insertBook.run(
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
        adminId
      );

      const bookId = Number(res.lastInsertRowid);
      insertSource.run(
        bookId,
        b.sourceName,
        b.sourceUrl,
        b.readingUrl,
        b.copyrightStatus,
        b.licenseInfo,
        b.availabilityType,
        b.externalIdentifier
      );

      for (const ch of b.chapters || []) {
        const wc = ch.content.split(/\s+/).filter(Boolean).length;
        const mins = Math.max(2, Math.round(wc / 180));
        insertChapter.run(bookId, ch.chapterNumber, ch.title, ch.content, wc, mins);
      }
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
