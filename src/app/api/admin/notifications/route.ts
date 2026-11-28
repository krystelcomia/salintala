import { NextRequest } from "next/server";
import { dbAll, dbGet, dbRun } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/audit";
import { notifyAllActiveStudents } from "@/lib/notifications";
import { sanitizeSingleLine, sanitizeText } from "@/lib/sanitize";

export async function GET() {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const notifications = await dbAll(
    "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 100",
    [auth.user.id]
  );

  const unreadRow = await dbGet<{ count: number }>(
    "SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0",
    [auth.user.id]
  );

  return Response.json({ notifications, unreadCount: unreadRow?.count ?? 0 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiAdmin();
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

export async function POST(request: NextRequest) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const body = (await request.json()) as Record<string, unknown>;
  const title = sanitizeSingleLine(body.title, 150);
  const message = sanitizeText(body.message, 800);
  const linkUrl = sanitizeSingleLine(body.linkUrl || "/student", 200);

  if (!title || !message) {
    return Response.json({ error: "Kinakailangan ang pamagat at mensahe ng anunsyo." }, { status: 400 });
  }

  await notifyAllActiveStudents({
    type: "announcement",
    title,
    message,
    linkUrl,
  });

  await logAdminAction({
    adminId: auth.user.id,
    action: "announcement_broadcast",
    targetType: "notification",
    details: `Broadcasted "${title}" to all active students`,
  });

  return Response.json({ ok: true });
}
