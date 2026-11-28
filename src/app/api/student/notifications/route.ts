import { NextRequest } from "next/server";
import { dbAll, dbGet, dbRun } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const notifications = await dbAll(
    `SELECT * FROM notifications
     WHERE user_id = ?
     ORDER BY created_at DESC, id DESC
     LIMIT 100`,
    [auth.user.id]
  );

  const unreadRow = await dbGet<{ count: number }>(
    "SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0",
    [auth.user.id]
  );

  return Response.json({ notifications, unreadCount: unreadRow?.count ?? 0 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const body = (await request.json()) as { notificationId?: number; markAll?: boolean };
  if (body.markAll) {
    await dbRun("UPDATE notifications SET is_read = 1 WHERE user_id = ?", [auth.user.id]);
  } else if (body.notificationId) {
    await dbRun("UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?", [
      body.notificationId,
      auth.user.id,
    ]);
  }

  const unreadRow = await dbGet<{ count: number }>(
    "SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0",
    [auth.user.id]
  );

  return Response.json({ ok: true, unreadCount: unreadRow?.count ?? 0 });
}
