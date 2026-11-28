import { NextRequest } from "next/server";
import { dbGet, dbRun, hashPassword, utcNow, verifyPassword } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { sanitizeSingleLine, sanitizeText } from "@/lib/sanitize";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  return Response.json({ user: auth.user });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const nowStr = utcNow();

    if (body.action === "change_password") {
      const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
      const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
      const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

      const row = await dbGet<{ password_hash: string }>(
        "SELECT password_hash FROM users WHERE id = ?",
        [user.id]
      );

      if (!row || !verifyPassword(currentPassword, row.password_hash)) {
        return Response.json({ error: "Mali ang kasalukuyang password." }, { status: 400 });
      }
      if (newPassword.length < 8) {
        return Response.json({ error: "Ang bagong password ay dapat may hindi bababa sa 8 karakter." }, { status: 400 });
      }
      if (newPassword !== confirmPassword) {
        return Response.json({ error: "Hindi magkatugma ang mga bagong password." }, { status: 400 });
      }

      await dbRun("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", [
        hashPassword(newPassword),
        nowStr,
        user.id,
      ]);
      return Response.json({ ok: true, message: "Matagumpay na na-update ang password." });
    }

    const fullName = body.fullName !== undefined ? sanitizeSingleLine(body.fullName, 120) : user.full_name;
    const bio = body.bio !== undefined ? sanitizeText(body.bio, 500) : user.bio;
    const themePreference =
      body.themePreference === "dark" || body.themePreference === "light"
        ? body.themePreference
        : user.theme_preference;
    const preferredGenres = Array.isArray(body.preferredGenres)
      ? body.preferredGenres.filter((x): x is string => typeof x === "string").slice(0, 13)
      : user.preferred_genres;

    if (!fullName || fullName.length < 2) {
      return Response.json({ error: "Ang buong pangalan ay dapat may hindi bababa sa 2 karakter." }, { status: 400 });
    }

    await dbRun(
      `UPDATE users
       SET full_name = ?, bio = ?, theme_preference = ?, preferred_genres = ?, updated_at = ?
       WHERE id = ?`,
      [fullName, bio, themePreference, JSON.stringify(preferredGenres), nowStr, user.id]
    );

    return Response.json({
      ok: true,
      user: {
        ...user,
        full_name: fullName,
        bio,
        theme_preference: themePreference,
        preferred_genres: preferredGenres,
      },
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to update profile." },
      { status: 500 }
    );
  }
}
