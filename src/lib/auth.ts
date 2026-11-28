import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "./db";

export const SESSION_COOKIE_NAME = "salintala_session";

export interface AuthUser {
  id: number;
  full_name: string;
  student_id: string | null;
  email: string;
  username: string;
  role: "student" | "admin";
  status: "active" | "deactivated" | "restricted";
  restriction_reason: string;
  bio: string;
  preferred_genres: string[];
  theme_preference: "light" | "dark";
  last_login_at: string | null;
  created_at: string;
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function createSessionForUser(
  userId: number,
  rememberMe: boolean,
  userAgent = ""
): { token: string; expiresAt: Date } {
  const db = getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const ttlHours = rememberMe ? 24 * 30 : 24;
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

  db.prepare(`
    INSERT INTO sessions (user_id, token_hash, remember_me, expires_at, user_agent)
    VALUES (?, ?, ?, ?, ?)
  `).run(userId, tokenHash, rememberMe ? 1 : 0, expiresAt.toISOString(), userAgent.slice(0, 300));

  db.prepare("UPDATE users SET last_login_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(
    userId
  );

  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date, rememberMe: boolean): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    ...(rememberMe ? { expires: expiresAt } : {}),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (existing) {
    const db = getDb();
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(existing));
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export function parsePreferredGenres(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const db = getDb();
  const row = db
    .prepare(`
      SELECT u.id, u.full_name, u.student_id, u.email, u.username, u.role, u.status,
             u.restriction_reason, u.bio, u.preferred_genres, u.theme_preference,
             u.last_login_at, u.created_at, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `)
    .get(hashToken(token)) as
    | (Omit<AuthUser, "preferred_genres"> & { preferred_genres: string; expires_at: string })
    | undefined;

  if (!row) return null;

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
    return null;
  }

  if (row.status === "deactivated") {
    return null;
  }

  return {
    id: row.id,
    full_name: row.full_name,
    student_id: row.student_id,
    email: row.email,
    username: row.username,
    role: row.role,
    status: row.status,
    restriction_reason: row.restriction_reason || "",
    bio: row.bio || "",
    preferred_genres: parsePreferredGenres(row.preferred_genres),
    theme_preference: row.theme_preference === "dark" ? "dark" : "light",
    last_login_at: row.last_login_at,
    created_at: row.created_at,
  };
}

export async function requireUserPage(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireStudentPage(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role === "admin") redirect("/admin");
  return user;
}

export async function requireAdminPage(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/student");
  return user;
}

export async function requireApiUser(): Promise<
  { user: AuthUser; error?: never } | { user?: never; error: Response }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: Response.json({ error: "Authentication required. Please log in." }, { status: 401 }),
    };
  }
  return { user };
}

export async function requireApiAdmin(): Promise<
  { user: AuthUser; error?: never } | { user?: never; error: Response }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: Response.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  if (user.role !== "admin") {
    return {
      error: Response.json({ error: "Forbidden: Administrator privileges required." }, { status: 403 }),
    };
  }
  return { user };
}

export async function requireApiStudent(): Promise<
  { user: AuthUser; error?: never } | { user?: never; error: Response }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: Response.json({ error: "Authentication required." }, { status: 401 }),
    };
  }
  if (user.role !== "student") {
    return {
      error: Response.json({ error: "Forbidden: Student account required." }, { status: 403 }),
    };
  }
  return { user };
}
