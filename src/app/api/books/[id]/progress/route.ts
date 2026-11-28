import { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiUser } from "@/lib/auth";
import { sanitizeSingleLine } from "@/lib/sanitize";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const user = auth.user;

  try {
    const { id } = await context.params;
    const bookId = Number.parseInt(id, 10);
    if (Number.isNaN(bookId)) {
      return Response.json({ error: "Invalid book ID." }, { status: 400 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const db = getDb();

    const book = db
      .prepare("SELECT id, title, reading_type, publication_status FROM books WHERE id = ?")
      .get(bookId) as
      | { id: number; title: string; reading_type: "hosted" | "external" | "preview"; publication_status: string }
      | undefined;

    if (!book || (book.publication_status !== "published" && user.role !== "admin")) {
      return Response.json({ error: "Book not found." }, { status: 404 });
    }

    const chapters = db
      .prepare("SELECT id, chapter_number, title FROM book_chapters WHERE book_id = ? ORDER BY chapter_number ASC")
      .all(bookId) as Array<{ id: number; chapter_number: number; title: string }>;

    const existing = db
      .prepare("SELECT * FROM reading_progress WHERE user_id = ? AND book_id = ?")
      .get(user.id, bookId) as
      | {
          id: number;
          status: string;
          is_favorite: number;
          total_reading_seconds: number;
          started_at: string | null;
          completed_at: string | null;
          progress_percent: number;
          current_chapter_number: number;
          scroll_offset_ratio: number;
          last_position_label: string;
        }
      | undefined;

    const deltaSeconds = Math.min(Math.max(Number(body.elapsedSeconds) || 0, 0), 600);
    const markCompleted = Boolean(body.markCompleted);
    const externalOpened = Boolean(body.externalOpened);

    if (book.reading_type !== "hosted") {
      // Never fabricate chapter/percentage progress for external/preview books
      const nextStatus = markCompleted
        ? "completed"
        : existing?.status === "completed"
          ? "completed"
          : "reading";
      const nextPercent = nextStatus === "completed" ? 100 : 0;
      const label =
        nextStatus === "completed"
          ? "Completed on external platform"
          : "Opened authorized external source";

      if (!existing) {
        db.prepare(`
          INSERT INTO reading_progress (
            user_id, book_id, current_chapter_number, scroll_offset_ratio, progress_percent,
            status, total_reading_seconds, last_position_label, external_opened_at, started_at, last_read_at, completed_at
          ) VALUES (?, ?, 1, 0, ?, ?, ?, ?, CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END, datetime('now'), datetime('now'), CASE WHEN ? = 'completed' THEN datetime('now') ELSE NULL END)
        `).run(user.id, bookId, nextPercent, nextStatus, deltaSeconds, label, externalOpened ? 1 : 0, nextStatus);
      } else {
        db.prepare(`
          UPDATE reading_progress
          SET status = ?,
              progress_percent = ?,
              last_position_label = ?,
              external_opened_at = COALESCE(CASE WHEN ? = 1 THEN datetime('now') ELSE NULL END, external_opened_at),
              started_at = COALESCE(started_at, datetime('now')),
              last_read_at = datetime('now'),
              completed_at = CASE WHEN ? = 'completed' THEN COALESCE(completed_at, datetime('now')) ELSE completed_at END,
              updated_at = datetime('now')
          WHERE user_id = ? AND book_id = ?
        `).run(nextStatus, nextPercent, label, externalOpened ? 1 : 0, nextStatus, user.id, bookId);
      }

      if (externalOpened) {
        db.prepare(`
          INSERT INTO reading_sessions (user_id, book_id, duration_seconds, progress_after)
          VALUES (?, ?, 0, ?)
        `).run(user.id, bookId, nextPercent);
      }

      const updated = db
        .prepare("SELECT * FROM reading_progress WHERE user_id = ? AND book_id = ?")
        .get(user.id, bookId);
      return Response.json({ progress: updated });
    }

    // Hosted book real chapter + scroll calculation
    const totalChapters = Math.max(chapters.length, 1);
    const requestedChapterNum = Math.min(
      Math.max(Number(body.chapterNumber) || existing?.current_chapter_number || 1, 1),
      totalChapters
    );
    const matchedChapter = chapters.find((c) => c.chapter_number === requestedChapterNum) || chapters[0] || null;
    const scrollRatio = Math.min(Math.max(Number(body.scrollOffsetRatio) || 0, 0), 1);

    const computedPercent = markCompleted
      ? 100
      : Math.min(
          100,
          Math.round((((requestedChapterNum - 1) + scrollRatio) / totalChapters) * 1000) / 10
        );

    const isCompleteNow = markCompleted || (requestedChapterNum === totalChapters && scrollRatio >= 0.92);
    const finalPercent = isCompleteNow ? 100 : computedPercent;
    const finalStatus = isCompleteNow || existing?.status === "completed" ? "completed" : "reading";

    const chapterTitle = matchedChapter ? matchedChapter.title : `Kabanata ${requestedChapterNum}`;
    const positionLabel = sanitizeSingleLine(
      body.positionLabel || `${chapterTitle} (${Math.round(scrollRatio * 100)}%)`,
      160
    );

    if (!existing) {
      db.prepare(`
        INSERT INTO reading_progress (
          user_id, book_id, current_chapter_id, current_chapter_number, scroll_offset_ratio,
          progress_percent, status, total_reading_seconds, last_position_label,
          started_at, last_read_at, completed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'), CASE WHEN ? = 'completed' THEN datetime('now') ELSE NULL END)
      `).run(
        user.id,
        bookId,
        matchedChapter?.id ?? null,
        requestedChapterNum,
        scrollRatio,
        finalPercent,
        finalStatus,
        deltaSeconds,
        positionLabel,
        finalStatus
      );
    } else {
      db.prepare(`
        UPDATE reading_progress
        SET current_chapter_id = ?,
            current_chapter_number = ?,
            scroll_offset_ratio = ?,
            progress_percent = ?,
            status = ?,
            total_reading_seconds = total_reading_seconds + ?,
            last_position_label = ?,
            started_at = COALESCE(started_at, datetime('now')),
            last_read_at = datetime('now'),
            completed_at = CASE WHEN ? = 'completed' THEN COALESCE(completed_at, datetime('now')) ELSE completed_at END,
            updated_at = datetime('now')
        WHERE user_id = ? AND book_id = ?
      `).run(
        matchedChapter?.id ?? null,
        requestedChapterNum,
        scrollRatio,
        finalPercent,
        finalStatus,
        deltaSeconds,
        positionLabel,
        finalStatus,
        user.id,
        bookId
      );
    }

    if (deltaSeconds > 0 || body.recordSession) {
      // Merge into recent reading session (within 10 minutes) or create a new reading session
      const recentSession = db
        .prepare(`
          SELECT id FROM reading_sessions
          WHERE user_id = ? AND book_id = ? AND datetime(ended_at) >= datetime('now', '-10 minutes')
          ORDER BY id DESC LIMIT 1
        `)
        .get(user.id, bookId) as { id: number } | undefined;

      if (recentSession) {
        db.prepare(`
          UPDATE reading_sessions
          SET duration_seconds = duration_seconds + ?,
              chapter_id = COALESCE(?, chapter_id),
              progress_after = ?,
              ended_at = datetime('now')
          WHERE id = ?
        `).run(deltaSeconds, matchedChapter?.id ?? null, finalPercent, recentSession.id);
      } else {
        db.prepare(`
          INSERT INTO reading_sessions (user_id, book_id, chapter_id, duration_seconds, progress_after)
          VALUES (?, ?, ?, ?, ?)
        `).run(user.id, bookId, matchedChapter?.id ?? null, deltaSeconds, finalPercent);
      }
    }

    const updated = db
      .prepare("SELECT * FROM reading_progress WHERE user_id = ? AND book_id = ?")
      .get(user.id, bookId);

    return Response.json({ progress: updated });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to save reading progress." },
      { status: 500 }
    );
  }
}
