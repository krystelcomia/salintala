import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { dbGet, dbRun, utcNow } from "./db";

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

export async function createSessionForUser(
  userId: number,
  rememberMe: boolean,
  userAgent = ""
): Promise<{ token: string; expiresAt: Date }> {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const ttlHours = rememberMe ? 24 * 30 : 24;
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
  const nowStr = utcNow();

  await dbRun(
    `INSERT INTO sessions (user_id, token_hash, remember_me, expires_at, user_agent)
     VALUES (?, ?, ?, ?, ?)`,
    [userId, tokenHash, rememberMe ? 1 : 0, expiresAt.toISOString(), userAgent.slice(0, 300)]
  );

  await dbRun("UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?", [
    nowStr,
    nowStr,
    userId,
  ]);

  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date, rememberMe: boolean): Promise<void> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const forwardedProto = headerStore.get("x-forwarded-proto") || "";
  const useSecureCookie =
    process.env.VERCEL === "1" || forwardedProto.split(",")[0].trim() === "https";

  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: useSecureCookie,
    ...(rememberMe
      ? {
          expires: expiresAt,
          maxAge: Math.max(60, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
        }
      : {}),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (existing) {
    await dbRun("DELETE FROM sessions WHERE token_hash = ?", [hashToken(existing)]);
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

  const row = await dbGet<Omit<AuthUser, "preferred_genres"> & { preferred_genres: string; expires_at: string }>(
    `SELECT u.id, u.full_name, u.student_id, u.email, u.username, u.role, u.status,
            u.restriction_reason, u.bio, u.preferred_genres, u.theme_preference,
            u.last_login_at, u.created_at, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    [hashToken(token)]
  );

  if (!row) return null;

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await dbRun("DELETE FROM sessions WHERE token_hash = ?", [hashToken(token)]);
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
      error: Response.json({ error: "Kinakailangan ang pag-log in. Pakipasok ang iyong account." }, { status: 401 }),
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
      error: Response.json({ error: "Kinakailangan ang pag-log in." }, { status: 401 }),
    };
  }
  if (user.role !== "admin") {
    return {
      error: Response.json({ error: "Ipinagbabawal: Kinakailangan ang karapatan ng tagapangasiwa." }, { status: 403 }),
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
      error: Response.json({ error: "Kinakailangan ang pag-log in." }, { status: 401 }),
    };
  }
  if (user.role !== "student") {
    return {
      error: Response.json({ error: "Ipinagbabawal: Kinakailangan ang account ng mag-aaral." }, { status: 403 }),
    };
  }
  return { user };
}
