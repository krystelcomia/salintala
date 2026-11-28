import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const email = sanitizeSingleLine(body.email, 160).toLowerCase();
    const verificationCode = sanitizeSingleLine(body.identityConfirm, 60);

    if (!email || !verificationCode) {
      return Response.json(
        { error: "Please enter both your registered email and Student ID (or Username) to verify your identity." },
        { status: 400 }
      );
    }

    const db = getDb();
    const user = db
      .prepare(`
        SELECT id, email, username, student_id, status
        FROM users
        WHERE LOWER(email) = ?
        LIMIT 1
      `)
      .get(email) as
      | { id: number; email: string; username: string; student_id: string | null; status: string }
      | undefined;

    if (!user) {
      return Response.json(
        { error: "No matching account found for those verification details." },
        { status: 404 }
      );
    }

    if (user.status === "deactivated") {
      return Response.json(
        { error: "Deactivated accounts cannot reset passwords. Contact an administrator." },
        { status: 403 }
      );
    }

    const matchesStudentId =
      user.student_id && user.student_id.toUpperCase() === verificationCode.toUpperCase();
    const matchesUsername = user.username.toLowerCase() === verificationCode.toLowerCase();

    if (!matchesStudentId && !matchesUsername) {
      return Response.json(
        { error: "Verification details did not match. Confirm your email and Student ID or Username." },
        { status: 400 }
      );
    }

    const rawToken = crypto.randomBytes(24).toString("hex");
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    db.prepare(`
      INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
      VALUES (?, ?, ?)
    `).run(user.id, tokenHash, expiresAt);

    return Response.json({
      ok: true,
      message: "Identity verified. Proceed to set your new password within 30 minutes.",
      resetUrl: `/reset-password?token=${rawToken}`,
      token: rawToken,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Password recovery request failed." },
      { status: 500 }
    );
  }
}
