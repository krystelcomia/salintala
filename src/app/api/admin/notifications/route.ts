import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/audit";
import { notifyAllActiveStudents } from "@/lib/notifications";
import { sanitizeSingleLine, sanitizeText } from "@/lib/sanitize";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;
  const db = getDb();

  const notifications = db
    .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100")
    .all(auth.user.id);

  const unreadRow = db
    .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0")
    .get(auth.user.id) as { count: number };

  return Response.json({ notifications, unreadCount: unreadRow.count });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;
  const db = getDb();

  const body = (await request.json()) as { notificationId?: number; markAll?: boolean };
  if (body.markAll) {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE user_id = ?").run(auth.user.id);
  } else if (body.notificationId) {
    db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?").run(
      body.notificationId,
      auth.user.id
    );
  }

  const unreadRow = db
    .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0")
    .get(auth.user.id) as { count: number };

  return Response.json({ ok: true, unreadCount: unreadRow.count });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const body = (await request.json()) as Record<string, unknown>;
  const title = sanitizeSingleLine(body.title, 150);
  const message = sanitizeText(body.message, 800);
  const linkUrl = sanitizeSingleLine(body.linkUrl || "/student", 200);

  if (!title || !message) {
    return Response.json({ error: "Announcement title and message are required." }, { status: 400 });
  }

  notifyAllActiveStudents({
    type: "announcement",
    title,
    message,
    linkUrl,
  });

  logAdminAction({
    adminId: auth.user.id,
    action: "announcement_broadcast",
    targetType: "notification",
    details: `Broadcasted "${title}" to all active students`,
  });

  return Response.json({ ok: true });
}
