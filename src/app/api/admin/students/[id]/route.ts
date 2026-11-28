import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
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

  const db = getDb();
  const student = db
    .prepare(`
      SELECT id, full_name, student_id, email, username, role, status, restriction_reason,
             bio, preferred_genres, theme_preference, last_login_at, created_at
      FROM users
      WHERE id = ? AND role = 'student'
    `)
    .get(studentId);

  if (!student) {
    return Response.json({ error: "Student not found." }, { status: 404 });
  }

  const readingProgress = db
    .prepare(`
      SELECT rp.*, b.title AS book_title, b.author AS book_author, b.cover_url, b.reading_type,
             g.name AS genre_name
      FROM reading_progress rp
      JOIN books b ON b.id = rp.book_id
      JOIN genres g ON g.id = b.genre_id
      WHERE rp.user_id = ?
      ORDER BY COALESCE(rp.last_read_at, rp.updated_at) DESC
    `)
    .all(studentId);

  const sessions = db
    .prepare(`
      SELECT rs.*, b.title AS book_title, bc.title AS chapter_title
      FROM reading_sessions rs
      JOIN books b ON b.id = rs.book_id
      LEFT JOIN book_chapters bc ON bc.id = rs.chapter_id
      WHERE rs.user_id = ?
      ORDER BY rs.ended_at DESC
      LIMIT 50
    `)
    .all(studentId);

  const reviews = db
    .prepare(`
      SELECT r.*, b.title AS book_title
      FROM book_reviews r
      JOIN books b ON b.id = r.book_id
      WHERE r.user_id = ?
      ORDER BY r.created_at DESC
    `)
    .all(studentId);

  const requests = db
    .prepare(`
      SELECT br.*, b.title AS linked_book_title
      FROM book_requests br
      LEFT JOIN books b ON b.id = br.linked_book_id
      WHERE br.user_id = ?
      ORDER BY br.created_at DESC
    `)
    .all(studentId);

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
  const status = body.status;
  const restrictionReason = sanitizeSingleLine(body.restrictionReason || "", 300);

  if (status !== "active" && status !== "deactivated" && status !== "restricted") {
    return Response.json({ error: "Status must be active, restricted, or deactivated." }, { status: 400 });
  }

  const db = getDb();
  const target = db
    .prepare("SELECT id, full_name, username FROM users WHERE id = ? AND role = 'student'")
    .get(studentId) as { id: number; full_name: string; username: string } | undefined;

  if (!target) {
    return Response.json({ error: "Student account not found." }, { status: 404 });
  }

  db.prepare(`
    UPDATE users
    SET status = ?, restriction_reason = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(status, status === "active" ? "" : restrictionReason, studentId);

  if (status === "deactivated") {
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(studentId);
  }

  logAdminAction({
    adminId: auth.user.id,
    action: `student_status_${status}`,
    targetType: "user",
    targetId: studentId,
    details: `${target.full_name} (@${target.username}) set to ${status}${restrictionReason ? `: ${restrictionReason}` : ""}`,
  });

  if (status !== "deactivated") {
    notifyUser({
      userId: studentId,
      type: "account_status",
      title: status === "active" ? "Account Re-activated" : "Account Restriction Notice",
      message:
        status === "active"
          ? "Your SalinTala student account is now active with full access."
          : `Your account has been restricted by an administrator. ${restrictionReason}`,
      linkUrl: "/student/profile",
    });
  }

  const updated = db
    .prepare("SELECT id, full_name, student_id, email, username, role, status, restriction_reason FROM users WHERE id = ?")
    .get(studentId);

  return Response.json({ student: updated });
}
