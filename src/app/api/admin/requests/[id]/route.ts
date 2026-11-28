import { NextRequest } from "next/server";
import { dbGet, dbRun, utcNow } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";
import { sanitizeText } from "@/lib/sanitize";

const ALLOWED_STATUSES = ["pending", "under_review", "approved", "added_to_library", "rejected"] as const;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const reqId = Number.parseInt(id, 10);
  if (Number.isNaN(reqId)) {
    return Response.json({ error: "Invalid request ID." }, { status: 400 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const status = String(body.status || "");
  const adminResponse = sanitizeText(body.adminResponse || "", 1500);
  const linkedBookId = body.linkedBookId ? Number.parseInt(String(body.linkedBookId), 10) : null;

  if (!ALLOWED_STATUSES.includes(status as (typeof ALLOWED_STATUSES)[number])) {
    return Response.json({ error: "Invalid request status." }, { status: 400 });
  }

  const existing = await dbGet<{
    id: number;
    user_id: number;
    title: string;
    linked_book_id: number | null;
  }>("SELECT * FROM book_requests WHERE id = ?", [reqId]);

  if (!existing) {
    return Response.json({ error: "Book request not found." }, { status: 404 });
  }

  const finalStatus = linkedBookId ? "added_to_library" : status;
  const nextBookId = linkedBookId ?? existing.linked_book_id ?? null;

  await dbRun(
    `UPDATE book_requests
     SET status = ?,
         admin_response = ?,
         linked_book_id = ?,
         reviewed_by = ?,
         updated_at = ?
     WHERE id = ?`,
    [finalStatus, adminResponse, nextBookId, auth.user.id, utcNow(), reqId]
  );

  await logAdminAction({
    adminId: auth.user.id,
    action: `request_${finalStatus}`,
    targetType: "book_request",
    targetId: reqId,
    details: `Updated request "${existing.title}" to ${finalStatus}`,
  });

  const statusLabelMap: Record<string, string> = {
    pending: "Nakabinbin",
    under_review: "Sinusuri",
    approved: "Naaprubahan",
    added_to_library: "Idinagdag sa Aklatan",
    rejected: "Tinanggihan",
  };

  await notifyUser({
    userId: existing.user_id,
    type: finalStatus === "added_to_library" ? "request_fulfilled" : "request_updated",
    title:
      finalStatus === "added_to_library"
        ? `Magagamit na ang Hiniling na Aklat: ${existing.title}`
        : `Na-update ang Hiling na Aklat (${statusLabelMap[finalStatus]})`,
    message:
      adminResponse ||
      `Ang iyong hiling para sa "${existing.title}" ay minarkahan ngayon bilang ${statusLabelMap[finalStatus]}.`,
    linkUrl: linkedBookId ? `/books/${linkedBookId}` : "/student/requests",
  });

  const updated = await dbGet(
    `SELECT br.*, b.title AS linked_book_title
     FROM book_requests br
     LEFT JOIN books b ON b.id = br.linked_book_id
     WHERE br.id = ?`,
    [reqId]
  );

  return Response.json({ request: updated });
}
