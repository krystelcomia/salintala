import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const db = getDb();

  const notifications = db
    .prepare(`
      SELECT * FROM notifications
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT 100
    `)
    .all(auth.user.id);

  const unreadRow = db
    .prepare("SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0")
    .get(auth.user.id) as { count: number };

  return Response.json({ notifications, unreadCount: unreadRow.count });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiUser();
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
