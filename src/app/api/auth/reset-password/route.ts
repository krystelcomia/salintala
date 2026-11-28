import { NextRequest } from "next/server";
import { getDb, hashPassword } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { notifyUser } from "@/lib/notifications";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const token = sanitizeSingleLine(body.token, 128);
    const newPassword = typeof body.password === "string" ? body.password : "";
    const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

    if (!token) {
      return Response.json({ error: "Missing or invalid password reset token." }, { status: 400 });
    }
    if (newPassword.length < 8) {
      return Response.json({ error: "New password must be at least 8 characters long." }, { status: 400 });
    }
    if (newPassword !== confirmPassword) {
      return Response.json({ error: "Passwords do not match." }, { status: 400 });
    }

    const db = getDb();
    const record = db
      .prepare(`
        SELECT id, user_id, expires_at, used_at
        FROM password_reset_tokens
        WHERE token_hash = ?
        LIMIT 1
      `)
      .get(hashToken(token)) as
      | { id: number; user_id: number; expires_at: string; used_at: string | null }
      | undefined;

    if (!record || record.used_at) {
      return Response.json({ error: "Reset token is invalid or has already been used." }, { status: 400 });
    }
    if (new Date(record.expires_at).getTime() <= Date.now()) {
      return Response.json({ error: "Reset token has expired. Please request a new reset." }, { status: 400 });
    }

    const newHash = hashPassword(newPassword);
    db.exec("BEGIN");
    try {
      db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
        newHash,
        record.user_id
      );
      db.prepare("UPDATE password_reset_tokens SET used_at = datetime('now') WHERE id = ?").run(record.id);
      db.prepare("DELETE FROM sessions WHERE user_id = ?").run(record.user_id);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }

    notifyUser({
      userId: record.user_id,
      type: "security",
      title: "Password Updated",
      message: "Your SalinTala password was successfully changed and prior sessions were signed out.",
      linkUrl: "/login",
    });

    return Response.json({
      ok: true,
      message: "Your password has been reset. You may now sign in with your new password.",
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to reset password." },
      { status: 500 }
    );
  }
}
