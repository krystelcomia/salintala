import { NextRequest } from "next/server";
import { dbGet, dbRun, utcNow } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const reviewId = Number.parseInt(id, 10);
  if (Number.isNaN(reviewId)) {
    return Response.json({ error: "Invalid review ID." }, { status: 400 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const isHidden = Boolean(body.isHidden);
  const hiddenReason = sanitizeSingleLine(body.reason || "", 300);

  const rev = await dbGet<{ id: number; user_id: number; book_id: number; book_title: string }>(
    `SELECT r.id, r.user_id, r.book_id, b.title AS book_title
     FROM book_reviews r
     JOIN books b ON b.id = r.book_id
     WHERE r.id = ?`,
    [reviewId]
  );

  if (!rev) {
    return Response.json({ error: "Review not found." }, { status: 404 });
  }

  await dbRun(
    `UPDATE book_reviews
     SET is_hidden = ?, hidden_reason = ?, moderated_by = ?, updated_at = ?
     WHERE id = ?`,
    [isHidden ? 1 : 0, isHidden ? hiddenReason : "", auth.user.id, utcNow(), reviewId]
  );

  await logAdminAction({
    adminId: auth.user.id,
    action: isHidden ? "review_hidden" : "review_restored",
    targetType: "book_review",
    targetId: reviewId,
    details: `${isHidden ? "Hid" : "Restored"} review on "${rev.book_title}"${hiddenReason ? ` (${hiddenReason})` : ""}`,
  });

  if (isHidden) {
    await notifyUser({
      userId: rev.user_id,
      type: "moderation",
      title: "Minoderate ang Pagsusuri",
      message: `Ang iyong pagsusuri sa "${rev.book_title}" ay itinago ng tagapangasiwa. ${hiddenReason}`,
      linkUrl: `/books/${rev.book_id}`,
    });
  }

  return Response.json({ ok: true, isHidden });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const reviewId = Number.parseInt(id, 10);
  if (Number.isNaN(reviewId)) {
    return Response.json({ error: "Invalid review ID." }, { status: 400 });
  }

  const rev = await dbGet<{ id: number; book_id: number; user_id: number }>(
    "SELECT id, book_id, user_id FROM book_reviews WHERE id = ?",
    [reviewId]
  );
  if (!rev) {
    return Response.json({ error: "Review not found." }, { status: 404 });
  }

  await dbRun("DELETE FROM book_reviews WHERE id = ?", [reviewId]);
  await logAdminAction({
    adminId: auth.user.id,
    action: "review_deleted",
    targetType: "book_review",
    targetId: reviewId,
    details: `Removed review #${reviewId} on book #${rev.book_id}`,
  });

  return Response.json({ ok: true });
}
