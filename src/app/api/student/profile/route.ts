import { NextRequest } from "next/server";
import { getDb, hashPassword, verifyPassword } from "@/lib/db";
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
    const db = getDb();

    if (body.action === "change_password") {
      const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
      const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
      const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

      const row = db
        .prepare("SELECT password_hash FROM users WHERE id = ?")
        .get(user.id) as { password_hash: string };

      if (!verifyPassword(currentPassword, row.password_hash)) {
        return Response.json({ error: "Current password is incorrect." }, { status: 400 });
      }
      if (newPassword.length < 8) {
        return Response.json({ error: "New password must be at least 8 characters long." }, { status: 400 });
      }
      if (newPassword !== confirmPassword) {
        return Response.json({ error: "New passwords do not match." }, { status: 400 });
      }

      db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
        hashPassword(newPassword),
        user.id
      );
      return Response.json({ ok: true, message: "Password updated successfully." });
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
      return Response.json({ error: "Full name must be at least 2 characters." }, { status: 400 });
    }

    db.prepare(`
      UPDATE users
      SET full_name = ?, bio = ?, theme_preference = ?, preferred_genres = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(fullName, bio, themePreference, JSON.stringify(preferredGenres), user.id);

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
