import { NextRequest } from "next/server";
import { dbAll, dbGet, dbRun, hashPassword, utcNow } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/audit";
import { isValidEmail, isValidUsername, sanitizeSingleLine } from "@/lib/sanitize";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const admins = await dbAll(
    `SELECT id, full_name, email, username, status, last_login_at, created_at
     FROM users WHERE role = 'admin' ORDER BY id ASC`
  );

  const auditLogs = await dbAll(
    `SELECT l.*, u.full_name AS admin_name, u.username AS admin_username
     FROM admin_activity_logs l
     JOIN users u ON u.id = l.admin_id
     ORDER BY l.created_at DESC, l.id DESC
     LIMIT 100`
  );

  return Response.json({ admins, auditLogs });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const fullName = sanitizeSingleLine(body.fullName, 120);
    const email = sanitizeSingleLine(body.email, 160).toLowerCase();
    const username = sanitizeSingleLine(body.username, 30).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!fullName || !isValidEmail(email) || !isValidUsername(username) || password.length < 10) {
      return Response.json(
        { error: "Magbigay ng buong pangalan, wastong email, username, at matibay na password (10+ karakter)." },
        { status: 400 }
      );
    }

    const dup = await dbGet(
      "SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?",
      [email, username]
    );
    if (dup) {
      return Response.json({ error: "Ginagamit na ang email o username na ito." }, { status: 409 });
    }

    const res = await dbRun(
      `INSERT INTO users (full_name, student_id, email, username, password_hash, role, status, terms_accepted_at)
       VALUES (?, NULL, ?, ?, ?, 'admin', 'active', ?)`,
      [fullName, email, username, hashPassword(password), utcNow()],
      { returningId: true }
    );

    const newAdminId = res.lastInsertRowid;
    await logAdminAction({
      adminId: auth.user.id,
      action: "admin_created",
      targetType: "user",
      targetId: newAdminId,
      details: `Provisioned administrator account for ${fullName} (@${username})`,
    });

    const created = await dbGet(
      "SELECT id, full_name, email, username, role, status, created_at FROM users WHERE id = ?",
      [newAdminId]
    );

    return Response.json({ admin: created }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to create admin account." },
      { status: 500 }
    );
  }
}
