import { NextRequest } from "next/server";
import { dbGet, dbRun, verifyPassword } from "@/lib/db";
import {
  createSessionForUser,
  hashToken,
  SESSION_COOKIE_NAME,
  setSessionCookie,
} from "@/lib/auth";
import { sanitizeSingleLine } from "@/lib/sanitize";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, no-cache, must-revalidate" };

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawIdentifier = sanitizeSingleLine(body.identifier, 160);
    const identifierLower = rawIdentifier.toLowerCase();
    const usernameLookup = identifierLower.replace(/^@+/, "");
    const identifierUpper = rawIdentifier.toUpperCase();
    const compactStudentIdUpper = rawIdentifier.replace(/\s+/g, "").toUpperCase();
    const password = typeof body.password === "string" ? body.password : "";
    const rememberMe = Boolean(body.rememberMe);

    if (!identifierLower || !password) {
      return Response.json(
        { error: "Pakilagay ang iyong email, username, o ID ng mag-aaral at password." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const user = await dbGet<{
      id: number;
      full_name: string;
      student_id: string | null;
      email: string;
      username: string;
      password_hash: string;
      role: "student" | "admin";
      status: "active" | "deactivated" | "restricted";
      restriction_reason: string;
    }>(
      `SELECT id, full_name, student_id, email, username, password_hash, role, status, restriction_reason
       FROM users
       WHERE LOWER(email) = ?
          OR LOWER(username) = ?
          OR (
            student_id IS NOT NULL
            AND (UPPER(student_id) = ? OR REPLACE(UPPER(student_id), ' ', '') = ?)
          )
       LIMIT 1`,
      [identifierLower, usernameLookup, identifierUpper, compactStudentIdUpper]
    );

    if (!user || !verifyPassword(password, user.password_hash)) {
      return Response.json(
        { error: "Mali ang email/username o password." },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    if (user.status === "deactivated") {
      return Response.json(
        { error: "Hindi aktibo ang iyong account. Makipag-ugnayan sa tagapangasiwa ng aklatan." },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    const previousToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (previousToken) {
      await dbRun("DELETE FROM sessions WHERE token_hash = ?", [hashToken(previousToken)]);
    }

    const userAgent = request.headers.get("user-agent") || "";
    const { token, expiresAt } = await createSessionForUser(user.id, rememberMe, userAgent);
    await setSessionCookie(token, expiresAt, rememberMe);

    return Response.json(
      {
        user: {
          id: user.id,
          full_name: user.full_name,
          student_id: user.student_id,
          email: user.email,
          username: user.username,
          role: user.role,
          status: user.status,
        },
        redirectTo: user.role === "admin" ? "/admin" : "/student",
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Hindi nagtagumpay ang pag-sign in." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
