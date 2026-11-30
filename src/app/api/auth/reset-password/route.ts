import { NextRequest } from "next/server";
import { dbGet, dbTransaction, hashPassword, utcNow } from "@/lib/db";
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
      return Response.json({ error: "Kulang o hindi wasto ang token sa pag-reset ng password." }, { status: 400 });
    }
    if (newPassword.length < 8) {
      return Response.json({ error: "Ang bagong password ay dapat may hindi bababa sa 8 karakter." }, { status: 400 });
    }
    if (newPassword !== confirmPassword) {
      return Response.json({ error: "Hindi magkatugma ang mga password." }, { status: 400 });
    }

    const record = await dbGet<{
      id: number;
      user_id: number;
      expires_at: string;
      used_at: string | null;
    }>(
      `SELECT id, user_id, expires_at, used_at
       FROM password_reset_tokens
       WHERE token_hash = ?
       LIMIT 1`,
      [hashToken(token)]
    );

    if (!record || record.used_at) {
      return Response.json({ error: "Hindi wasto o nagamit na ang token sa pag-reset." }, { status: 400 });
    }
    if (new Date(record.expires_at).getTime() <= Date.now()) {
      return Response.json({ error: "Nag-expire na ang token. Mangyaring humiling muli ng pag-reset." }, { status: 400 });
    }

    const newHash = hashPassword(newPassword);
    const nowStr = utcNow();

    await dbTransaction(async (tx) => {
      await tx.run("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", [
        newHash,
        nowStr,
        record.user_id,
      ]);
      await tx.run("UPDATE password_reset_tokens SET used_at = ? WHERE id = ?", [nowStr, record.id]);
      await tx.run("DELETE FROM sessions WHERE user_id = ?", [record.user_id]);
    });

    await notifyUser({
      userId: record.user_id,
      type: "security",
      title: "Na-update ang Password",
      message: "Matagumpay na napalitan ang iyong password sa SalinTala at nai-sign out ang mga naunang sesyon.",
      linkUrl: "/login",
    });

    return Response.json(
      {
        ok: true,
        message: "Na-reset na ang iyong password. Maaari ka nang mag-sign in gamit ang bagong password.",
      },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to reset password." },
      { status: 500 }
    );
  }
}
