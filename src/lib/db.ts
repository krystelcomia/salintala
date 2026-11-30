import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { Pool, types, type PoolClient } from "@neondatabase/serverless";
import { seedVerifiedBooks } from "./catalog-seed";

// Ensure Postgres BIGINT (20) and NUMERIC (1700) return standard JS numbers
types.setTypeParser(20, (val) => (val === null ? 0 : Number.parseInt(val, 10)));
types.setTypeParser(1700, (val) => (val === null ? 0 : Number.parseFloat(val)));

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
    name: "Mga Materyales sa Pag-aaral at Edukasyon",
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

export function utcNow(): string {
  return new Date().toISOString().replace("T", " ").slice(0, 19);
}

export function utcMinutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString().replace("T", " ").slice(0, 19);
}

export function hashPassword(password: string): string {
  const normalized = password.normalize("NFC");
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(normalized, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  try {
    const normalized = password.normalize("NFC");
    const parts = storedHash.split(":");
    if (parts.length !== 2) return false;
    const [salt, originalHex] = parts;
    if (!salt || !originalHex) return false;
    const derived = crypto.scryptSync(normalized, salt, 64);
    const original = Buffer.from(originalHex, "hex");
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

type SqlParam = string | number | null;
type SQLiteInstance = InstanceType<typeof import("node:sqlite").DatabaseSync>;

export interface DbRunner {
  all<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T[]>;
  get<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T | undefined>;
  run(
    sql: string,
    params?: SqlParam[],
    opts?: { returningId?: boolean }
  ): Promise<{ lastInsertRowid: number; changes: number }>;
  exec(sql: string): Promise<void>;
}

const globalForDb = globalThis as unknown as {
  __salintalaSqlite?: SQLiteInstance;
  __salintalaPgPool?: Pool;
  __salintalaInitPromise?: Promise<void>;
};

function getPostgresUrl(): string {
  const direct =
    process.env.DATABASE_URL_POOLED ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.STORAGE_DATABASE_URL ||
    process.env.NEON_DATABASE_URL;
  if (direct) return direct;

  for (const [key, val] of Object.entries(process.env)) {
    if (
      val &&
      /^.*_(DATABASE_URL|POSTGRES_URL)(_POOLED)?$/i.test(key) &&
      (val.startsWith("postgres://") || val.startsWith("postgresql://"))
    ) {
      return val;
    }
  }
  return "";
}

export function isPostgresMode(): boolean {
  return Boolean(getPostgresUrl());
}

export function isPersistentDatabase(): boolean {
  return isPostgresMode() || process.env.VERCEL !== "1";
}

function toPgPlaceholders(sql: string): string {
  let idx = 0;
  let inSingleQuote = false;
  let out = "";
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== "\\") {
      inSingleQuote = !inSingleQuote;
      out += ch;
      continue;
    }
    if (ch === "?" && !inSingleQuote) {
      idx += 1;
      out += `$${idx}`;
      continue;
    }
    out += ch;
  }
  return out;
}

function getSqliteInstance(): SQLiteInstance {
  if (!globalForDb.__salintalaSqlite) {
    const configured = process.env.SALINTALA_DB_PATH;
    const dbPath = configured
      ? path.resolve(configured)
      : process.env.VERCEL === "1"
        ? path.join("/tmp", "salintala.db")
        : path.join(process.cwd(), "data", "salintala.db");

    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const sqliteMod = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite");
    if (!sqliteMod?.DatabaseSync) {
      throw new Error("node:sqlite is unavailable and no DATABASE_URL is configured.");
    }
    const db = new sqliteMod.DatabaseSync(dbPath);
    db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
    globalForDb.__salintalaSqlite = db;
  }
  return globalForDb.__salintalaSqlite;
}

function getPgPool(): Pool {
  if (!globalForDb.__salintalaPgPool) {
    const pool = new Pool({
      connectionString: getPostgresUrl(),
      max: 10,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 10000,
    });
    pool.on("error", () => {
      globalForDb.__salintalaPgPool = undefined;
    });
    globalForDb.__salintalaPgPool = pool;
  }
  return globalForDb.__salintalaPgPool;
}

function isTransientPgError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /ECONNRESET|ETIMEDOUT|EPIPE|Connection terminated|socket hang up|WebSocket|fetch failed/i.test(
    msg
  );
}

async function withPgRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (!isTransientPgError(err)) throw err;
    globalForDb.__salintalaPgPool = undefined;
    return fn();
  }
}

function makeSqliteRunner(db: SQLiteInstance): DbRunner {
  return {
    async all<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []) {
      return db.prepare(sql).all(...params) as T[];
    },
    async get<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []) {
      return db.prepare(sql).get(...params) as T | undefined;
    },
    async run(sql: string, params: SqlParam[] = []) {
      const info = db.prepare(sql).run(...params);
      return {
        lastInsertRowid: Number(info.lastInsertRowid || 0),
        changes: Number(info.changes || 0),
      };
    },
    async exec(sql: string) {
      db.exec(sql);
    },
  };
}

function makePgRunner(client: Pool | PoolClient): DbRunner {
  const isRootPool = client instanceof Pool;
  const execQuery = async <R>(op: () => Promise<R>): Promise<R> =>
    isRootPool ? withPgRetry(op) : op();

  return {
    async all<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []) {
      const res = await execQuery(() => client.query(toPgPlaceholders(sql), params));
      return res.rows as T[];
    },
    async get<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []) {
      const res = await execQuery(() => client.query(toPgPlaceholders(sql), params));
      return res.rows[0] as T | undefined;
    },
    async run(sql: string, params: SqlParam[] = [], opts?: { returningId?: boolean }) {
      let pgSql = toPgPlaceholders(sql).trim();
      if (opts?.returningId && !/\bRETURNING\b/i.test(pgSql)) {
        pgSql = `${pgSql} RETURNING id`;
      }
      const res = await execQuery(() => client.query(pgSql, params));
      const insertedId = res.rows?.[0]?.id ? Number(res.rows[0].id) : 0;
      return {
        lastInsertRowid: insertedId,
        changes: Number(res.rowCount || 0),
      };
    },
    async exec(sql: string) {
      await execQuery(() => client.query(sql));
    },
  };
}

const SQLITE_DDL = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    student_id TEXT UNIQUE,
    email TEXT NOT NULL UNIQUE,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    recovery_code_hash TEXT DEFAULT '',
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

  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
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
`;

const POSTGRES_DDL = `
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    full_name TEXT NOT NULL,
    student_id TEXT UNIQUE,
    email TEXT NOT NULL UNIQUE,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    recovery_code_hash TEXT DEFAULT '',
    role TEXT NOT NULL CHECK(role IN ('student', 'admin')) DEFAULT 'student',
    status TEXT NOT NULL CHECK(status IN ('active', 'deactivated', 'restricted')) DEFAULT 'active',
    restriction_reason TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    preferred_genres TEXT DEFAULT '[]',
    theme_preference TEXT NOT NULL CHECK(theme_preference IN ('light', 'dark')) DEFAULT 'light',
    terms_accepted_at TEXT,
    last_login_at TEXT,
    created_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS'),
    updated_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    remember_me INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    user_agent TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS genres (
    id SERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL UNIQUE,
    description TEXT DEFAULT '',
    display_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS books (
    id SERIAL PRIMARY KEY,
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
    created_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS'),
    updated_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS book_sources (
    id SERIAL PRIMARY KEY,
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
    id SERIAL PRIMARY KEY,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    chapter_number INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    word_count INTEGER NOT NULL DEFAULT 0,
    estimated_minutes INTEGER NOT NULL DEFAULT 5,
    created_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS'),
    UNIQUE(book_id, chapter_number)
  );

  CREATE TABLE IF NOT EXISTS reading_progress (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    current_chapter_id INTEGER REFERENCES book_chapters(id) ON DELETE SET NULL,
    current_chapter_number INTEGER NOT NULL DEFAULT 1,
    scroll_offset_ratio DOUBLE PRECISION NOT NULL DEFAULT 0,
    progress_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK(status IN ('want_to_read', 'reading', 'completed')) DEFAULT 'reading',
    is_favorite INTEGER NOT NULL DEFAULT 0,
    total_reading_seconds INTEGER NOT NULL DEFAULT 0,
    last_position_label TEXT DEFAULT '',
    external_opened_at TEXT,
    started_at TEXT,
    last_read_at TEXT,
    completed_at TEXT,
    updated_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS'),
    UNIQUE(user_id, book_id)
  );

  CREATE TABLE IF NOT EXISTS reading_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    chapter_id INTEGER REFERENCES book_chapters(id) ON DELETE SET NULL,
    started_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS'),
    ended_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS'),
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    progress_after DOUBLE PRECISION NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS book_views (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    viewed_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS bookmarks (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    chapter_id INTEGER REFERENCES book_chapters(id) ON DELETE CASCADE,
    chapter_number INTEGER NOT NULL DEFAULT 1,
    position_ratio DOUBLE PRECISION NOT NULL DEFAULT 0,
    note TEXT DEFAULT '',
    excerpt TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS book_reviews (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    is_hidden INTEGER NOT NULL DEFAULT 0,
    hidden_reason TEXT DEFAULT '',
    moderated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS'),
    updated_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS'),
    UNIQUE(user_id, book_id)
  );

  CREATE TABLE IF NOT EXISTS review_likes (
    id SERIAL PRIMARY KEY,
    review_id INTEGER NOT NULL REFERENCES book_reviews(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS'),
    UNIQUE(review_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS book_requests (
    id SERIAL PRIMARY KEY,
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
    created_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS'),
    updated_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    link_url TEXT DEFAULT '',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS admin_activity_logs (
    id SERIAL PRIMARY KEY,
    admin_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT DEFAULT '',
    details TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT to_char(timezone('UTC', now()), 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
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
`;

async function seedCoreData(runner: DbRunner): Promise<void> {
  const existingGenres = await runner.get<{ count: number }>("SELECT COUNT(*) AS count FROM genres");
  if ((existingGenres?.count ?? 0) < FILIPINO_GENRES.length) {
    for (const g of FILIPINO_GENRES) {
      await runner.run(
        `INSERT INTO genres (slug, name, description, display_order)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(slug) DO UPDATE SET
           name = excluded.name,
           description = excluded.description,
           display_order = excluded.display_order`,
        [g.slug, g.name, g.description, g.display_order]
      );
    }
  } else {
    await runner.run(
      `UPDATE genres SET name = ?, description = ? WHERE slug = ? AND name = ?`,
      [
        "Mga Materyales sa Pag-aaral at Edukasyon",
        "Mga sanggunian, gabay sa wika, at babasahing pang-edukasyon.",
        "educational-and-learning-materials",
        "Educational and Learning Materials",
      ]
    );
  }

  const adminEmail = process.env.SALINTALA_ADMIN_EMAIL || "admin@salintala.ph";
  const adminPassword = process.env.SALINTALA_ADMIN_PASSWORD || "SalinTalaAdmin!2026";
  const existingAdmin = await runner.get<{ id: number }>(
    "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
  );

  if (!existingAdmin) {
    await runner.run(
      `INSERT INTO users (full_name, student_id, email, username, password_hash, role, status, bio, terms_accepted_at)
       VALUES (?, NULL, ?, ?, ?, 'admin', 'active', ?, ?)
       ON CONFLICT DO NOTHING`,
      [
        "Tagapangasiwa ng SalinTala",
        adminEmail.toLowerCase(),
        "admin_salintala",
        hashPassword(adminPassword),
        "Punong Tagapangasiwa ng SalinTala Digital Filipino Library",
        utcNow(),
      ]
    );
  }

  await seedVerifiedBooks(runner);
}

async function runSafeMigrations(runner: DbRunner, isPg: boolean): Promise<void> {
  if (isPg) {
    await runner.exec(
      "ALTER TABLE users ADD COLUMN IF NOT EXISTS recovery_code_hash TEXT DEFAULT '';"
    );
    return;
  }
  const cols = await runner.all<{ name: string }>("PRAGMA table_info(users)");
  if (!cols.some((c) => c.name === "recovery_code_hash")) {
    await runner.exec("ALTER TABLE users ADD COLUMN recovery_code_hash TEXT DEFAULT '';");
  }
}

async function ensureInitialized(): Promise<void> {
  if (!globalForDb.__salintalaInitPromise) {
    globalForDb.__salintalaInitPromise = (async () => {
      if (isPostgresMode()) {
        const runner = makePgRunner(getPgPool());
        await runner.exec(POSTGRES_DDL);
        await runSafeMigrations(runner, true);
        await seedCoreData(runner);
      } else {
        const runner = makeSqliteRunner(getSqliteInstance());
        await runner.exec(SQLITE_DDL);
        await runSafeMigrations(runner, false);
        await seedCoreData(runner);
      }
    })().catch((err) => {
      globalForDb.__salintalaInitPromise = undefined;
      throw err;
    });
  }
  await globalForDb.__salintalaInitPromise;
}

export async function dbAll<T = Record<string, unknown>>(
  sql: string,
  params: SqlParam[] = []
): Promise<T[]> {
  await ensureInitialized();
  if (isPostgresMode()) {
    return makePgRunner(getPgPool()).all<T>(sql, params);
  }
  return makeSqliteRunner(getSqliteInstance()).all<T>(sql, params);
}

export async function dbGet<T = Record<string, unknown>>(
  sql: string,
  params: SqlParam[] = []
): Promise<T | undefined> {
  await ensureInitialized();
  if (isPostgresMode()) {
    return makePgRunner(getPgPool()).get<T>(sql, params);
  }
  return makeSqliteRunner(getSqliteInstance()).get<T>(sql, params);
}

export async function dbRun(
  sql: string,
  params: SqlParam[] = [],
  opts?: { returningId?: boolean }
): Promise<{ lastInsertRowid: number; changes: number }> {
  await ensureInitialized();
  if (isPostgresMode()) {
    return makePgRunner(getPgPool()).run(sql, params, opts);
  }
  return makeSqliteRunner(getSqliteInstance()).run(sql, params, opts);
}

export async function dbTransaction<T>(fn: (tx: DbRunner) => Promise<T>): Promise<T> {
  await ensureInitialized();
  if (isPostgresMode()) {
    const client = await getPgPool().connect();
    try {
      await client.query("BEGIN");
      const result = await fn(makePgRunner(client));
      await client.query("COMMIT");
      return result;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  } else {
    const db = getSqliteInstance();
    db.exec("BEGIN");
    try {
      const result = await fn(makeSqliteRunner(db));
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
}
