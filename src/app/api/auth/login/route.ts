import { NextRequest } from "next/server";
import { getDb, verifyPassword } from "@/lib/db";
import { createSessionForUser, setSessionCookie } from "@/lib/auth";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const identifier = sanitizeSingleLine(body.identifier, 160).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const rememberMe = Boolean(body.rememberMe);

    if (!identifier || !password) {
      return Response.json({ error: "Please enter your email or username and password." }, { status: 400 });
    }

    const db = getDb();
    const user = db
      .prepare(`
        SELECT id, full_name, student_id, email, username, password_hash, role, status, restriction_reason
        FROM users
        WHERE LOWER(email) = ? OR LOWER(username) = ?
        LIMIT 1
      `)
      .get(identifier, identifier) as
      | {
          id: number;
          full_name: string;
          student_id: string | null;
          email: string;
          username: string;
          password_hash: string;
          role: "student" | "admin";
          status: "active" | "deactivated" | "restricted";
          restriction_reason: string;
        }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      return Response.json({ error: "Invalid email/username or password." }, { status: 401 });
    }

    if (user.status === "deactivated") {
      return Response.json(
        { error: "Your account has been deactivated by an administrator. Please contact support." },
        { status: 403 }
      );
    }

    const userAgent = request.headers.get("user-agent") || "";
    const { token, expiresAt } = createSessionForUser(user.id, rememberMe, userAgent);
    await setSessionCookie(token, expiresAt, rememberMe);

    return Response.json({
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
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Login failed." },
      { status: 500 }
    );
  }
}
