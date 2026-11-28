import { NextRequest } from "next/server";
import { getDb, hashPassword } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/audit";
import { isValidEmail, isValidUsername, sanitizeSingleLine } from "@/lib/sanitize";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;
  const db = getDb();

  const admins = db
    .prepare(`
      SELECT id, full_name, email, username, status, last_login_at, created_at
      FROM users WHERE role = 'admin' ORDER BY id ASC
    `)
    .all();

  const auditLogs = db
    .prepare(`
      SELECT l.*, u.full_name AS admin_name, u.username AS admin_username
      FROM admin_activity_logs l
      JOIN users u ON u.id = l.admin_id
      ORDER BY l.created_at DESC, l.id DESC
      LIMIT 100
    `)
    .all();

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
        { error: "Provide full name, valid email, username, and a strong password (10+ characters)." },
        { status: 400 }
      );
    }

    const db = getDb();
    const dup = db
      .prepare("SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?")
      .get(email, username);
    if (dup) {
      return Response.json({ error: "Email or username already exists." }, { status: 409 });
    }

    const res = db
      .prepare(`
        INSERT INTO users (full_name, student_id, email, username, password_hash, role, status, terms_accepted_at)
        VALUES (?, NULL, ?, ?, ?, 'admin', 'active', datetime('now'))
      `)
      .run(fullName, email, username, hashPassword(password));

    const newAdminId = Number(res.lastInsertRowid);
    logAdminAction({
      adminId: auth.user.id,
      action: "admin_created",
      targetType: "user",
      targetId: newAdminId,
      details: `Provisioned administrator account for ${fullName} (@${username})`,
    });

    const created = db
      .prepare("SELECT id, full_name, email, username, role, status, created_at FROM users WHERE id = ?")
      .get(newAdminId);

    return Response.json({ admin: created }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to create admin account." },
      { status: 500 }
    );
  }
}
