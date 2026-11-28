import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { notifyAllAdmins, notifyUser } from "@/lib/notifications";
import { isValidHttpUrl, sanitizeSingleLine, sanitizeText } from "@/lib/sanitize";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const db = getDb();

  const requests = db
    .prepare(`
      SELECT br.*, b.title AS linked_book_title
      FROM book_requests br
      LEFT JOIN books b ON b.id = br.linked_book_id
      WHERE br.user_id = ?
      ORDER BY br.updated_at DESC, br.id DESC
    `)
    .all(auth.user.id);

  return Response.json({ requests });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  if (user.status === "restricted") {
    return Response.json(
      { error: `Your account is restricted from submitting book requests: ${user.restriction_reason || "Contact Admin"}` },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const title = sanitizeSingleLine(body.title, 180);
    const author = sanitizeSingleLine(body.author || "", 150);
    const genreName = sanitizeSingleLine(body.genreName, 80);
    const sourceUrl = sanitizeSingleLine(body.sourceUrl || "", 400);
    const reason = sanitizeText(body.reason, 1200);
    const additionalMessage = sanitizeText(body.additionalMessage || "", 1200);

    if (!title || title.length < 2) {
      return Response.json({ error: "Please provide the book title." }, { status: 400 });
    }
    if (!genreName) {
      return Response.json({ error: "Please select a genre." }, { status: 400 });
    }
    if (sourceUrl && !isValidHttpUrl(sourceUrl)) {
      return Response.json({ error: "Source URL must start with http:// or https://." }, { status: 400 });
    }
    if (!reason || reason.length < 5) {
      return Response.json({ error: "Please explain why you are requesting this book." }, { status: 400 });
    }

    const db = getDb();
    const res = db
      .prepare(`
        INSERT INTO book_requests (user_id, title, author, genre_name, source_url, reason, additional_message, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
      `)
      .run(user.id, title, author, genreName, sourceUrl, reason, additionalMessage);

    const requestId = Number(res.lastInsertRowid);

    notifyUser({
      userId: user.id,
      type: "request_received",
      title: "Book Request Received",
      message: `Your request for "${title}" has been submitted and is pending administrator review.`,
      linkUrl: "/student/requests",
    });

    notifyAllAdmins({
      type: "book_request",
      title: "New Student Book Request",
      message: `${user.full_name} (@${user.username}) requested "${title}" (${genreName}).`,
      linkUrl: "/admin/requests",
    });

    const created = db
      .prepare("SELECT * FROM book_requests WHERE id = ?")
      .get(requestId);

    return Response.json({ request: created }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to submit book request." },
      { status: 500 }
    );
  }
}
