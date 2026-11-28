import { NextRequest } from "next/server";
import { dbAll, dbGet, dbRun, hashPassword, utcNow } from "@/lib/db";
import { requireApiAdmin } from "@/lib/auth";
import { logAdminAction } from "@/lib/audit";
import { notifyUser } from "@/lib/notifications";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const studentId = Number.parseInt(id, 10);
  if (Number.isNaN(studentId)) {
    return Response.json({ error: "Invalid student ID." }, { status: 400 });
  }

  const student = await dbGet(
    `SELECT id, full_name, student_id, email, username, role, status, restriction_reason,
            bio, preferred_genres, theme_preference, last_login_at, created_at
     FROM users
     WHERE id = ? AND role = 'student'`,
    [studentId]
  );

  if (!student) {
    return Response.json({ error: "Student not found." }, { status: 404 });
  }

  const readingProgress = await dbAll(
    `SELECT rp.*, b.title AS book_title, b.author AS book_author, b.cover_url, b.reading_type,
            g.name AS genre_name
     FROM reading_progress rp
     JOIN books b ON b.id = rp.book_id
     JOIN genres g ON g.id = b.genre_id
     WHERE rp.user_id = ?
     ORDER BY COALESCE(rp.last_read_at, rp.updated_at) DESC`,
    [studentId]
  );

  const sessions = await dbAll(
    `SELECT rs.*, b.title AS book_title, bc.title AS chapter_title
     FROM reading_sessions rs
     JOIN books b ON b.id = rs.book_id
     LEFT JOIN book_chapters bc ON bc.id = rs.chapter_id
     WHERE rs.user_id = ?
     ORDER BY rs.ended_at DESC
     LIMIT 50`,
    [studentId]
  );

  const reviews = await dbAll(
    `SELECT r.*, b.title AS book_title
     FROM book_reviews r
     JOIN books b ON b.id = r.book_id
     WHERE r.user_id = ?
     ORDER BY r.created_at DESC`,
    [studentId]
  );

  const requests = await dbAll(
    `SELECT br.*, b.title AS linked_book_title
     FROM book_requests br
     LEFT JOIN books b ON b.id = br.linked_book_id
     WHERE br.user_id = ?
     ORDER BY br.created_at DESC`,
    [studentId]
  );

  return Response.json({
    student,
    readingProgress,
    sessions,
    reviews,
    requests,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAdmin();
  if (auth.error) return auth.error;

  const { id } = await context.params;
  const studentId = Number.parseInt(id, 10);
  if (Number.isNaN(studentId)) {
    return Response.json({ error: "Invalid student ID." }, { status: 400 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const target = await dbGet<{ id: number; full_name: string; username: string }>(
    "SELECT id, full_name, username FROM users WHERE id = ? AND role = 'student'",
    [studentId]
  );

  if (!target) {
    return Response.json({ error: "Hindi natagpuan ang account ng mag-aaral." }, { status: 404 });
  }

  if (body.action === "reset_password") {
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    if (newPassword.length < 8) {
      return Response.json(
        { error: "Ang bagong password ay dapat may hindi bababa sa 8 karakter." },
        { status: 400 }
      );
    }

    await dbRun("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?", [
      hashPassword(newPassword),
      utcNow(),
      studentId,
    ]);
    await dbRun("DELETE FROM sessions WHERE user_id = ?", [studentId]);

    await logAdminAction({
      adminId: auth.user.id,
      action: "student_password_reset",
      targetType: "user",
      targetId: studentId,
      details: `Reset password for ${target.full_name} (@${target.username})`,
    });

    await notifyUser({
      userId: studentId,
      type: "security",
      title: "Na-reset ng Tagapangasiwa ang Password",
      message:
        "Itinakda ng tagapangasiwa ang iyong bagong password upang makapag-sign in ka muli sa iyong dashboard.",
      linkUrl: "/login",
    });

    return Response.json({ ok: true, message: "Matagumpay na na-reset ang password ng mag-aaral." });
  }

  const status = body.status;
  const restrictionReason = sanitizeSingleLine(body.restrictionReason || "", 300);

  if (status !== "active" && status !== "deactivated" && status !== "restricted") {
    return Response.json({ error: "Ang katayuan ay dapat active, restricted, o deactivated." }, { status: 400 });
  }

  await dbRun(
    `UPDATE users
     SET status = ?, restriction_reason = ?, updated_at = ?
     WHERE id = ?`,
    [status, status === "active" ? "" : restrictionReason, utcNow(), studentId]
  );

  if (status === "deactivated") {
    await dbRun("DELETE FROM sessions WHERE user_id = ?", [studentId]);
  }

  await logAdminAction({
    adminId: auth.user.id,
    action: `student_status_${status}`,
    targetType: "user",
    targetId: studentId,
    details: `${target.full_name} (@${target.username}) set to ${status}${restrictionReason ? `: ${restrictionReason}` : ""}`,
  });

  if (status !== "deactivated") {
    await notifyUser({
      userId: studentId,
      type: "account_status",
      title: status === "active" ? "Aktibo Muli ang Account" : "Paunawa sa Limitasyon ng Account",
      message:
        status === "active"
          ? "Ang iyong account ng mag-aaral sa SalinTala ay aktibo na muli at may ganap na pag-access."
          : `Nilimitahan ng tagapangasiwa ang iyong account. ${restrictionReason}`,
      linkUrl: "/student/profile",
    });
  }

  const updated = await dbGet(
    "SELECT id, full_name, student_id, email, username, role, status, restriction_reason FROM users WHERE id = ?",
    [studentId]
  );

  return Response.json({ student: updated });
}
