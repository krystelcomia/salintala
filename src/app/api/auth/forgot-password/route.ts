import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { dbGet, dbRun, verifyPassword } from "@/lib/db";
import { hashToken } from "@/lib/auth";
import { isValidRecoveryCode, sanitizeSingleLine } from "@/lib/sanitize";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawIdentifier = sanitizeSingleLine(body.identifier ?? body.email, 160);
    const identifierLower = rawIdentifier.toLowerCase();
    const usernameLookup = identifierLower.replace(/^@+/, "");
    const identifierUpper = rawIdentifier.toUpperCase();
    const compactStudentIdUpper = rawIdentifier.replace(/\s+/g, "").toUpperCase();
    const recoveryCode = sanitizeSingleLine(body.recoveryCode, 12);

    if (!identifierLower || !recoveryCode) {
      return Response.json(
        { error: "Pakilagay ang iyong nakarehistrong email, username, o ID ng mag-aaral at 6-digit na code sa pagbawi." },
        { status: 400 }
      );
    }

    if (!isValidRecoveryCode(recoveryCode)) {
      return Response.json(
        { error: "Ang code sa pagbawi ay dapat binubuo ng eksaktong 6 na numero (hal., 123456)." },
        { status: 400 }
      );
    }

    const user = await dbGet<{
      id: number;
      email: string;
      status: string;
      recovery_code_hash: string | null;
    }>(
      `SELECT id, email, status, recovery_code_hash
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

    if (!user) {
      return Response.json(
        { error: "Walang natagpuang account para sa nakalagay na email, username, o ID." },
        { status: 404 }
      );
    }

    if (user.status === "deactivated") {
      return Response.json(
        { error: "Hindi maaaring mag-reset ng password ang mga hindi aktibong account. Makipag-ugnayan sa tagapangasiwa." },
        { status: 403 }
      );
    }

    if (!user.recovery_code_hash || !verifyPassword(recoveryCode, user.recovery_code_hash)) {
      return Response.json(
        { error: "Mali ang iyong 6-digit na code sa pagbawi. Gamitin ang eksaktong code na itinakda mo noong ginawa ang account." },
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

    return Response.json(
      {
        ok: true,
        message: "Naberipika ang iyong 6-digit na code sa pagbawi. Magtakda ng bagong password sa loob ng 30 minuto.",
        resetUrl: `/reset-password?token=${rawToken}`,
        token: rawToken,
      },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Nabigo ang pagbawi ng password." },
      { status: 500 }
    );
  }
}
