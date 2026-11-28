import { NextRequest } from "next/server";
import { dbAll, dbGet, dbRun } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { notifyAllAdmins, notifyUser } from "@/lib/notifications";
import { isValidHttpUrl, sanitizeSingleLine, sanitizeText } from "@/lib/sanitize";

export async function GET() {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;

  const requests = await dbAll(
    `SELECT br.*, b.title AS linked_book_title
     FROM book_requests br
     LEFT JOIN books b ON b.id = br.linked_book_id
     WHERE br.user_id = ?
     ORDER BY br.updated_at DESC, br.id DESC`,
    [auth.user.id]
  );

  return Response.json({ requests });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  if (user.status === "restricted") {
    return Response.json(
      { error: `Limitado ang iyong account sa paghiling ng aklat: ${user.restriction_reason || "Makipag-ugnayan sa Tagapangasiwa"}` },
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
      return Response.json({ error: "Pakilagay ang pamagat ng aklat." }, { status: 400 });
    }
    if (!genreName) {
      return Response.json({ error: "Pakipili ang kategorya." }, { status: 400 });
    }
    if (sourceUrl && !isValidHttpUrl(sourceUrl)) {
      return Response.json({ error: "Ang URL ng pinagmulan ay dapat magsimula sa http:// o https://." }, { status: 400 });
    }
    if (!reason || reason.length < 5) {
      return Response.json({ error: "Pakipaliwanag kung bakit mo hinihiling ang aklat na ito." }, { status: 400 });
    }

    const res = await dbRun(
      `INSERT INTO book_requests (user_id, title, author, genre_name, source_url, reason, additional_message, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [user.id, title, author, genreName, sourceUrl, reason, additionalMessage],
      { returningId: true }
    );

    const requestId = res.lastInsertRowid;

    await notifyUser({
      userId: user.id,
      type: "request_received",
      title: "Natanggap ang Hiling na Aklat",
      message: `Naisumite na ang iyong hiling para sa "${title}" at kasalukuyang naghihintay ng pagsusuri ng tagapangasiwa.`,
      linkUrl: "/student/requests",
    });

    await notifyAllAdmins({
      type: "book_request",
      title: "Bagong Hiling na Aklat ng Mag-aaral",
      message: `Hiniling ni ${user.full_name} (@${user.username}) ang "${title}" (${genreName}).`,
      linkUrl: "/admin/requests",
    });

    const created = await dbGet("SELECT * FROM book_requests WHERE id = ?", [requestId]);

    return Response.json({ request: created }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to submit book request." },
      { status: 500 }
    );
  }
}
