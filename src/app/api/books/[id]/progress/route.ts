import { NextRequest } from "next/server";
import { dbAll, dbGet, dbRun, utcMinutesAgo, utcNow } from "@/lib/db";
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

    const book = await dbGet<{
      id: number;
      title: string;
      reading_type: "hosted" | "external" | "preview";
      publication_status: string;
    }>("SELECT id, title, reading_type, publication_status FROM books WHERE id = ?", [bookId]);

    if (!book || (book.publication_status !== "published" && user.role !== "admin")) {
      return Response.json({ error: "Book not found." }, { status: 404 });
    }

    const chapters = await dbAll<{ id: number; chapter_number: number; title: string }>(
      "SELECT id, chapter_number, title FROM book_chapters WHERE book_id = ? ORDER BY chapter_number ASC",
      [bookId]
    );

    const existing = await dbGet<{
      id: number;
      status: string;
      is_favorite: number;
      total_reading_seconds: number;
      started_at: string | null;
      completed_at: string | null;
      external_opened_at: string | null;
      progress_percent: number;
      current_chapter_number: number;
      scroll_offset_ratio: number;
      last_position_label: string;
    }>("SELECT * FROM reading_progress WHERE user_id = ? AND book_id = ?", [user.id, bookId]);

    const deltaSeconds = Math.min(Math.max(Number(body.elapsedSeconds) || 0, 0), 600);
    const markCompleted = Boolean(body.markCompleted);
    const externalOpened = Boolean(body.externalOpened);
    const nowStr = utcNow();

    if (book.reading_type !== "hosted") {
      const nextStatus = markCompleted
        ? "completed"
        : existing?.status === "completed"
          ? "completed"
          : "reading";
      const nextPercent = nextStatus === "completed" ? 100 : 0;
      const label =
        nextStatus === "completed"
          ? "Natapos sa panlabas na plataporma"
          : "Binuksan ang awtorisadong panlabas na pinagmulan";
      const nextExtOpenedAt = externalOpened ? nowStr : existing?.external_opened_at ?? null;
      const nextStartedAt = existing?.started_at ?? nowStr;
      const nextCompletedAt =
        nextStatus === "completed" ? existing?.completed_at ?? nowStr : existing?.completed_at ?? null;

      if (!existing) {
        await dbRun(
          `INSERT INTO reading_progress (
             user_id, book_id, current_chapter_number, scroll_offset_ratio, progress_percent,
             status, total_reading_seconds, last_position_label, external_opened_at,
             started_at, last_read_at, completed_at, updated_at
           ) VALUES (?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            user.id,
            bookId,
            nextPercent,
            nextStatus,
            deltaSeconds,
            label,
            nextExtOpenedAt,
            nextStartedAt,
            nowStr,
            nextCompletedAt,
            nowStr,
          ]
        );
      } else {
        await dbRun(
          `UPDATE reading_progress
           SET status = ?,
               progress_percent = ?,
               last_position_label = ?,
               external_opened_at = ?,
               started_at = ?,
               last_read_at = ?,
               completed_at = ?,
               updated_at = ?
           WHERE user_id = ? AND book_id = ?`,
          [
            nextStatus,
            nextPercent,
            label,
            nextExtOpenedAt,
            nextStartedAt,
            nowStr,
            nextCompletedAt,
            nowStr,
            user.id,
            bookId,
          ]
        );
      }

      if (externalOpened) {
        await dbRun(
          `INSERT INTO reading_sessions (user_id, book_id, duration_seconds, progress_after, started_at, ended_at)
           VALUES (?, ?, 0, ?, ?, ?)`,
          [user.id, bookId, nextPercent, nowStr, nowStr]
        );
      }

      const updated = await dbGet("SELECT * FROM reading_progress WHERE user_id = ? AND book_id = ?", [
        user.id,
        bookId,
      ]);
      return Response.json({ progress: updated });
    }

    // Hosted book real chapter + scroll calculation
    const totalChapters = Math.max(chapters.length, 1);
    const requestedChapterNum = Math.min(
      Math.max(Number(body.chapterNumber) || existing?.current_chapter_number || 1, 1),
      totalChapters
    );
    const matchedChapter =
      chapters.find((c) => c.chapter_number === requestedChapterNum) || chapters[0] || null;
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

    const nextStartedAt = existing?.started_at ?? nowStr;
    const nextCompletedAt =
      finalStatus === "completed" ? existing?.completed_at ?? nowStr : existing?.completed_at ?? null;

    if (!existing) {
      await dbRun(
        `INSERT INTO reading_progress (
           user_id, book_id, current_chapter_id, current_chapter_number, scroll_offset_ratio,
           progress_percent, status, total_reading_seconds, last_position_label,
           started_at, last_read_at, completed_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          user.id,
          bookId,
          matchedChapter?.id ?? null,
          requestedChapterNum,
          scrollRatio,
          finalPercent,
          finalStatus,
          deltaSeconds,
          positionLabel,
          nextStartedAt,
          nowStr,
          nextCompletedAt,
          nowStr,
        ]
      );
    } else {
      await dbRun(
        `UPDATE reading_progress
         SET current_chapter_id = ?,
             current_chapter_number = ?,
             scroll_offset_ratio = ?,
             progress_percent = ?,
             status = ?,
             total_reading_seconds = total_reading_seconds + ?,
             last_position_label = ?,
             started_at = ?,
             last_read_at = ?,
             completed_at = ?,
             updated_at = ?
         WHERE user_id = ? AND book_id = ?`,
        [
          matchedChapter?.id ?? null,
          requestedChapterNum,
          scrollRatio,
          finalPercent,
          finalStatus,
          deltaSeconds,
          positionLabel,
          nextStartedAt,
          nowStr,
          nextCompletedAt,
          nowStr,
          user.id,
          bookId,
        ]
      );
    }

    if (deltaSeconds > 0 || body.recordSession) {
      const recentCutoff = utcMinutesAgo(10);
      const recentSession = await dbGet<{ id: number }>(
        `SELECT id FROM reading_sessions
         WHERE user_id = ? AND book_id = ? AND ended_at >= ?
         ORDER BY id DESC LIMIT 1`,
        [user.id, bookId, recentCutoff]
      );

      if (recentSession) {
        await dbRun(
          `UPDATE reading_sessions
           SET duration_seconds = duration_seconds + ?,
               chapter_id = COALESCE(?, chapter_id),
               progress_after = ?,
               ended_at = ?
           WHERE id = ?`,
          [deltaSeconds, matchedChapter?.id ?? null, finalPercent, nowStr, recentSession.id]
        );
      } else {
        await dbRun(
          `INSERT INTO reading_sessions (user_id, book_id, chapter_id, duration_seconds, progress_after, started_at, ended_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [user.id, bookId, matchedChapter?.id ?? null, deltaSeconds, finalPercent, nowStr, nowStr]
        );
      }
    }

    const updated = await dbGet("SELECT * FROM reading_progress WHERE user_id = ? AND book_id = ?", [
      user.id,
      bookId,
    ]);

    return Response.json({ progress: updated });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Failed to save reading progress." },
      { status: 500 }
    );
  }
}
