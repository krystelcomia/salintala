import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { dbGet, dbRun } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const email = sanitizeSingleLine(body.email, 160).toLowerCase();
    const verificationCode = sanitizeSingleLine(body.identityConfirm, 60);

    if (!email || !verificationCode) {
      return Response.json(
        { error: "Pakilagay ang iyong nakarehistrong email at ID ng Mag-aaral (o Username) upang maberipika." },
        { status: 400 }
      );
    }

    const user = await dbGet<{
      id: number;
      email: string;
      username: string;
      student_id: string | null;
      status: string;
    }>(
      `SELECT id, email, username, student_id, status
       FROM users
       WHERE LOWER(email) = ?
       LIMIT 1`,
      [email]
    );

    if (!user) {
      return Response.json(
        { error: "Walang natagpuang account para sa mga detalyeng iyon." },
        { status: 404 }
      );
    }

    if (user.status === "deactivated") {
      return Response.json(
        { error: "Hindi maaaring mag-reset ng password ang mga hindi aktibong account. Makipag-ugnayan sa tagapangasiwa." },
        { status: 403 }
      );
    }

    const matchesStudentId =
      user.student_id && user.student_id.toUpperCase() === verificationCode.toUpperCase();
    const matchesUsername = user.username.toLowerCase() === verificationCode.toLowerCase();

    if (!matchesStudentId && !matchesUsername) {
      return Response.json(
        { error: "Hindi nagtugma ang mga detalye. Kumpirmahin ang iyong email at ID ng Mag-aaral o Username." },
        { status: 400 }
      );
    }

    const rawToken = crypto.randomBytes(24).toString("hex");
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    await dbRun(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES (?, ?, ?)`,
      [user.id, tokenHash, expiresAt]
    );

    return Response.json({
      ok: true,
      message: "Naberipika ang pagkakakilanlan. Magpatuloy sa pagtatakda ng bagong password sa loob ng 30 minuto.",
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
