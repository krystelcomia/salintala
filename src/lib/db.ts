import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { seedVerifiedBooks } from "./catalog-seed";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

export type SQLiteDB = InstanceType<typeof DatabaseSync>;

export const FILIPINO_GENRES = [
  {
    slug: "maikling-kuwento",
    name: "Maikling Kuwento",
    description: "Mga maikling kathang pampanitikan na may masining na banghay at aral.",
    display_order: 1,
  },
  {
    slug: "nobela",
    name: "Nobela",
    description: "Mahahabang salaysay na sumasalamin sa kasaysayan, lipunan, at damdaming Pilipino.",
    display_order: 2,
  },
  {
    slug: "pabula",
    name: "Pabula",
    description: "Mga kuwentong may mga hayop na tauhan na nagbibigay ng mabuting asal.",
    display_order: 3,
  },
  {
    slug: "alamat",
    name: "Alamat",
    description: "Mga katutubong salaysay tungkol sa pinagmulan ng mga bagay, lugar, at kalikasan.",
    display_order: 4,
  },
  {
    slug: "mitolohiya",
    name: "Mitolohiya",
    description: "Mga epiko at sinaunang paniniwala tungkol sa mga bathala, diwata, at bayani.",
    display_order: 5,
  },
  {
    slug: "tula",
    name: "Tula",
    description: "Mga obra sa sukat, tugma, at malayang taludturan ng makatang Pilipino.",
    display_order: 6,
  },
  {
    slug: "sanaysay",
    name: "Sanaysay",
    description: "Mga makabuluhang akda sa kaisipan, kultura, kasaysayan, at karunungan.",
    display_order: 7,
  },
  {
    slug: "dula",
    name: "Dula",
    description: "Mga akdang pampanitikang isinulat para sa tanghalan at pagtatanghal.",
    display_order: 8,
  },
  {
    slug: "kuwentong-pambata",
    name: "Kuwentong Pambata",
    description: "Mga aklat at kuwentong angkop sa kabataan at batang mambabasa.",
    display_order: 9,
  },
  {
    slug: "panitikang-pilipino",
    name: "Panitikang Pilipino",
    description: "Mga piling akdang pambansa mula sa iba't ibang rehiyon at panahon ng Pilipinas.",
    display_order: 10,
  },
  {
    slug: "klasikong-panitikan",
    name: "Klasikong Panitikan",
    description: "Mga pamanang akda ng mga klasikong manunulat at bayani ng bansa.",
    display_order: 11,
  },
  {
    slug: "educational-and-learning-materials",
    name: "Educational and Learning Materials",
    description: "Mga sanggunian, gabay sa wika, at babasahing pang-edukasyon.",
    display_order: 12,
  },
  {
    slug: "iba-pang-mga-kategorya",
    name: "Iba pang mga Kategorya",
    description: "Mga iba pang babasahin, dokumento, at koleksyong pangkultura.",
    display_order: 13,
  },
] as const;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

const globalForDb = globalThis as unknown as {
  __salintalaDb?: SQLiteDB;
  __salintalaInitialized?: boolean;
};

function getDbFilePath(): string {
  const configured = process.env.SALINTALA_DB_PATH;
  if (configured) return path.resolve(configured);
  return path.join(process.cwd(), "data", "salintala.db");
}

function initSchema(db: SQLiteDB): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      student_id TEXT UNIQUE,
      email TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'admin')) DEFAULT 'student',
      status TEXT NOT NULL CHECK(status IN ('active', 'deactivated', 'restricted')) DEFAULT 'active',
      restriction_reason TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      preferred_genres TEXT DEFAULT '[]',
      theme_preference TEXT NOT NULL CHECK(theme_preference IN ('light', 'dark')) DEFAULT 'light',
      terms_accepted_at TEXT,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      remember_me INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      user_agent TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS genres (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      author TEXT NOT NULL,
      description TEXT NOT NULL,
      synopsis TEXT NOT NULL,
      keywords TEXT DEFAULT '',
      genre_id INTEGER NOT NULL REFERENCES genres(id),
      cover_url TEXT NOT NULL,
      publication_year INTEGER,
      language TEXT NOT NULL DEFAULT 'Tagalog / Filipino',
      reading_type TEXT NOT NULL CHECK(reading_type IN ('hosted', 'external', 'preview')) DEFAULT 'hosted',
      publication_status TEXT NOT NULL CHECK(publication_status IN ('published', 'draft', 'archived')) DEFAULT 'published',
      is_featured INTEGER NOT NULL DEFAULT 0,
      estimated_reading_minutes INTEGER NOT NULL DEFAULT 15,
      total_views INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS book_sources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL UNIQUE REFERENCES books(id) ON DELETE CASCADE,
      source_name TEXT NOT NULL,
      source_url TEXT NOT NULL,
      reading_url TEXT NOT NULL,
      copyright_status TEXT NOT NULL,
      license_info TEXT NOT NULL,
      availability_type TEXT NOT NULL CHECK(availability_type IN ('full-text', 'preview', 'external-link')) DEFAULT 'full-text',
      is_verified INTEGER NOT NULL DEFAULT 0,
      verified_at TEXT,
      external_identifier TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS book_chapters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      chapter_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      word_count INTEGER NOT NULL DEFAULT 0,
      estimated_minutes INTEGER NOT NULL DEFAULT 5,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(book_id, chapter_number)
    );

    CREATE TABLE IF NOT EXISTS reading_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      current_chapter_id INTEGER REFERENCES book_chapters(id) ON DELETE SET NULL,
      current_chapter_number INTEGER NOT NULL DEFAULT 1,
      scroll_offset_ratio REAL NOT NULL DEFAULT 0,
      progress_percent REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK(status IN ('want_to_read', 'reading', 'completed')) DEFAULT 'reading',
      is_favorite INTEGER NOT NULL DEFAULT 0,
      total_reading_seconds INTEGER NOT NULL DEFAULT 0,
      last_position_label TEXT DEFAULT '',
      external_opened_at TEXT,
      started_at TEXT,
      last_read_at TEXT,
      completed_at TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, book_id)
    );

    CREATE TABLE IF NOT EXISTS reading_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      chapter_id INTEGER REFERENCES book_chapters(id) ON DELETE SET NULL,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      ended_at TEXT NOT NULL DEFAULT (datetime('now')),
      duration_seconds INTEGER NOT NULL DEFAULT 0,
      progress_after REAL NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS book_views (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      viewed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookmarks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      chapter_id INTEGER REFERENCES book_chapters(id) ON DELETE CASCADE,
      chapter_number INTEGER NOT NULL DEFAULT 1,
      position_ratio REAL NOT NULL DEFAULT 0,
      note TEXT DEFAULT '',
      excerpt TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS book_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL,
      is_hidden INTEGER NOT NULL DEFAULT 0,
      hidden_reason TEXT DEFAULT '',
      moderated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, book_id)
    );

    CREATE TABLE IF NOT EXISTS review_likes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      review_id INTEGER NOT NULL REFERENCES book_reviews(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(review_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS book_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      author TEXT DEFAULT '',
      genre_name TEXT NOT NULL,
      source_url TEXT DEFAULT '',
      reason TEXT NOT NULL,
      additional_message TEXT DEFAULT '',
      status TEXT NOT NULL CHECK(status IN ('pending', 'under_review', 'approved', 'added_to_library', 'rejected')) DEFAULT 'pending',
      admin_response TEXT DEFAULT '',
      linked_book_id INTEGER REFERENCES books(id) ON DELETE SET NULL,
      reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link_url TEXT DEFAULT '',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT DEFAULT '',
      details TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_books_genre ON books(genre_id);
    CREATE INDEX IF NOT EXISTS idx_books_status ON books(publication_status);
    CREATE INDEX IF NOT EXISTS idx_chapters_book ON book_chapters(book_id, chapter_number);
    CREATE INDEX IF NOT EXISTS idx_progress_user ON reading_progress(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON reading_sessions(user_id, ended_at);
    CREATE INDEX IF NOT EXISTS idx_sessions_book ON reading_sessions(book_id, ended_at);
    CREATE INDEX IF NOT EXISTS idx_reviews_book ON book_reviews(book_id, is_hidden);
    CREATE INDEX IF NOT EXISTS idx_requests_user ON book_requests(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at);
    CREATE INDEX IF NOT EXISTS idx_book_views_user ON book_views(user_id, viewed_at);
  `);
}

function seedCoreData(db: SQLiteDB): void {
  const upsertGenre = db.prepare(`
    INSERT INTO genres (slug, name, description, display_order)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      display_order = excluded.display_order
  `);

  for (const g of FILIPINO_GENRES) {
    upsertGenre.run(g.slug, g.name, g.description, g.display_order);
  }

  const adminEmail = process.env.SALINTALA_ADMIN_EMAIL || "admin@salintala.ph";
  const adminPassword = process.env.SALINTALA_ADMIN_PASSWORD || "SalinTalaAdmin!2026";
  const existingAdmin = db
    .prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1")
    .get() as { id: number } | undefined;

  if (!existingAdmin) {
    db.prepare(`
      INSERT INTO users (full_name, student_id, email, username, password_hash, role, status, bio, terms_accepted_at)
      VALUES (?, NULL, ?, ?, ?, 'admin', 'active', ?, datetime('now'))
    `).run(
      "Tagapangasiwa ng SalinTala",
      adminEmail,
      "admin_salintala",
      hashPassword(adminPassword),
      "Punong Tagapangasiwa ng SalinTala Digital Filipino Library"
    );
  }

  seedVerifiedBooks(db);
}

export function getDb(): SQLiteDB {
  if (!globalForDb.__salintalaDb) {
    const dbPath = getDbFilePath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new DatabaseSync(dbPath);
    initSchema(db);
    seedCoreData(db);
    globalForDb.__salintalaDb = db;
    globalForDb.__salintalaInitialized = true;
  }
  return globalForDb.__salintalaDb;
}
