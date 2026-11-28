import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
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

  const db = getDb();
  const rev = db
    .prepare(`
      SELECT r.id, r.user_id, r.book_id, b.title AS book_title
      FROM book_reviews r
      JOIN books b ON b.id = r.book_id
      WHERE r.id = ?
    `)
    .get(reviewId) as { id: number; user_id: number; book_id: number; book_title: string } | undefined;

  if (!rev) {
    return Response.json({ error: "Review not found." }, { status: 404 });
  }

  db.prepare(`
    UPDATE book_reviews
    SET is_hidden = ?, hidden_reason = ?, moderated_by = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(isHidden ? 1 : 0, isHidden ? hiddenReason : "", auth.user.id, reviewId);

  logAdminAction({
    adminId: auth.user.id,
    action: isHidden ? "review_hidden" : "review_restored",
    targetType: "book_review",
    targetId: reviewId,
    details: `${isHidden ? "Hid" : "Restored"} review on "${rev.book_title}"${hiddenReason ? ` (${hiddenReason})` : ""}`,
  });

  if (isHidden) {
    notifyUser({
      userId: rev.user_id,
      type: "moderation",
      title: "Review Moderated",
      message: `Your review on "${rev.book_title}" was hidden by an administrator. ${hiddenReason}`,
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

  const db = getDb();
  const rev = db.prepare("SELECT id, book_id, user_id FROM book_reviews WHERE id = ?").get(reviewId) as
    | { id: number; book_id: number; user_id: number }
    | undefined;
  if (!rev) {
    return Response.json({ error: "Review not found." }, { status: 404 });
  }

  db.prepare("DELETE FROM book_reviews WHERE id = ?").run(reviewId);
  logAdminAction({
    adminId: auth.user.id,
    action: "review_deleted",
    targetType: "book_review",
    targetId: reviewId,
    details: `Removed review #${reviewId} on book #${rev.book_id}`,
  });

  return Response.json({ ok: true });
}
