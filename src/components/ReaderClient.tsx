"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  List,
  ShieldAlert,
  Trash2,
  Type,
  X,
} from "lucide-react";
import { BookCoverImage } from "./BookCoverImage";
import { useToast } from "./ToastProvider";

interface ChapterData {
  id: number;
  chapter_number: number;
  title: string;
  content: string;
  word_count: number;
  estimated_minutes: number;
}

interface BookmarkData {
  id: number;
  chapter_number: number;
  chapter_title: string | null;
  position_ratio: number;
  note: string;
  created_at: string;
}

interface ReaderPayload {
  book: {
    id: number;
    title: string;
    author: string;
    cover_url: string;
    genre_name: string;
    reading_type: "hosted" | "external" | "preview";
    source_name: string | null;
    source_url: string | null;
    reading_url: string | null;
    copyright_status: string | null;
    license_info: string | null;
    estimated_reading_minutes: number;
  };
  chapters: ChapterData[];
  progress: {
    status: "want_to_read" | "reading" | "completed";
    current_chapter_number: number;
    scroll_offset_ratio: number;
    progress_percent: number;
  } | null;
  bookmarks: BookmarkData[];
}

export function ReaderClient({ bookId }: { bookId: number }) {
  const { toast } = useToast();
  const searchParams = useSearchParams();

  const [data, setData] = useState<ReaderPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [currentChapter, setCurrentChapter] = useState(1);
  const [scrollRatio, setScrollRatio] = useState(0);
  const [progressPercent, setProgressPercent] = useState(0);
  const [bookStatus, setBookStatus] = useState<string>("reading");

  // Reader customization
  const [fontSize, setFontSize] = useState<"sm" | "base" | "lg" | "xl">("lg");
  const [lineSpacing, setLineSpacing] = useState<"compact" | "normal" | "relaxed" | "wide">("relaxed");
  const [readerTheme, setReaderTheme] = useState<"cream" | "sepia" | "dark">("cream");
  const [tocOpen, setTocOpen] = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [bookmarkNote, setBookmarkNote] = useState("");
  const [savingIndicator, setSavingIndicator] = useState("");

  const contentRef = useRef<HTMLDivElement | null>(null);
  const pendingScrollRatioRef = useRef<number | null>(null);
  const lastSavedTickRef = useRef<number>(0);
  const currentChapterRef = useRef(1);
  const scrollRatioRef = useRef(0);

  useEffect(() => {
    currentChapterRef.current = currentChapter;
  }, [currentChapter]);

  useEffect(() => {
    scrollRatioRef.current = scrollRatio;
  }, [scrollRatio]);

  useEffect(() => {
    fetch(`/api/books/${bookId}?includeContent=1`)
      .then((r) => r.json())
      .then((res) => {
        if (res.error) {
          setError(res.error);
          return;
        }
        setData(res);
        const qpChapter = Number.parseInt(searchParams.get("chapter") || "", 10);
        const qpRatio = Number.parseFloat(searchParams.get("ratio") || "");
        const initialChap =
          !Number.isNaN(qpChapter) && qpChapter >= 1
            ? qpChapter
            : res.progress?.current_chapter_number || 1;
        const initialRatio =
          !Number.isNaN(qpRatio) && qpRatio >= 0
            ? qpRatio
            : res.progress?.scroll_offset_ratio || 0;

        setCurrentChapter(initialChap);
        setScrollRatio(initialRatio);
        setProgressPercent(res.progress?.progress_percent || 0);
        setBookStatus(res.progress?.status || "reading");
        pendingScrollRatioRef.current = initialRatio;
      })
      .catch(() => setError("Failed to load reading interface."))
      .finally(() => setLoading(false));
  }, [bookId, searchParams]);

  const persistProgress = useCallback(
    async (opts: {
      chapterNumber?: number;
      ratio?: number;
      elapsedSeconds?: number;
      markCompleted?: boolean;
      recordSession?: boolean;
      externalOpened?: boolean;
      keepalive?: boolean;
    }) => {
      if (!data) return;
      const chapNum = opts.chapterNumber ?? currentChapterRef.current;
      const ratio = opts.ratio ?? scrollRatioRef.current;
      try {
        setSavingIndicator("Saving...");
        const res = await fetch(`/api/books/${bookId}/progress`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: Boolean(opts.keepalive),
          body: JSON.stringify({
            chapterNumber: chapNum,
            scrollOffsetRatio: ratio,
            elapsedSeconds: opts.elapsedSeconds || 0,
            markCompleted: Boolean(opts.markCompleted),
            recordSession: Boolean(opts.recordSession),
            externalOpened: Boolean(opts.externalOpened),
          }),
        });
        if (res.ok) {
          const json = await res.json();
          if (json.progress) {
            setProgressPercent(json.progress.progress_percent || 0);
            setBookStatus(json.progress.status || "reading");
          }
          setSavingIndicator("Saved");
          setTimeout(() => setSavingIndicator(""), 1600);
        }
      } catch {
        setSavingIndicator("");
      }
    },
    [bookId, data]
  );

  // Restore saved scroll position when chapter mounts
  useEffect(() => {
    if (!data || data.book.reading_type !== "hosted") return;
    if (pendingScrollRatioRef.current === null) return;

    const targetRatio = pendingScrollRatioRef.current;
    pendingScrollRatioRef.current = null;

    requestAnimationFrame(() => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0 && targetRatio > 0) {
        window.scrollTo({ top: Math.round(docHeight * targetRatio), behavior: "instant" as ScrollBehavior });
      } else {
        window.scrollTo({ top: 0 });
      }
    });
  }, [currentChapter, data]);

  // Track scroll & reading heartbeat for hosted books
  useEffect(() => {
    if (!data || data.book.reading_type !== "hosted") return;
    lastSavedTickRef.current = Date.now();

    let scrollTimer: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;
      setScrollRatio(ratio);
      scrollRatioRef.current = ratio;

      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        const now = Date.now();
        const elapsed = Math.min(60, Math.round((now - lastSavedTickRef.current) / 1000));
        lastSavedTickRef.current = now;
        persistProgress({
          chapterNumber: currentChapterRef.current,
          ratio,
          elapsedSeconds: elapsed,
          recordSession: true,
        });
      }, 1200);
    };

    const heartbeat = setInterval(() => {
      const now = Date.now();
      const elapsed = Math.min(60, Math.round((now - lastSavedTickRef.current) / 1000));
      if (elapsed >= 5) {
        lastSavedTickRef.current = now;
        persistProgress({
          chapterNumber: currentChapterRef.current,
          ratio: scrollRatioRef.current,
          elapsedSeconds: elapsed,
          recordSession: true,
        });
      }
    }, 15000);

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        const now = Date.now();
        const elapsed = Math.min(60, Math.round((now - lastSavedTickRef.current) / 1000));
        lastSavedTickRef.current = now;
        persistProgress({
          chapterNumber: currentChapterRef.current,
          ratio: scrollRatioRef.current,
          elapsedSeconds: elapsed,
          recordSession: true,
          keepalive: true,
        });
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    // Record initial opening session
    persistProgress({ chapterNumber: currentChapterRef.current, ratio: scrollRatioRef.current, recordSession: true });

    return () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      clearInterval(heartbeat);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [data, persistProgress]);

  const switchChapter = (nextChapterNum: number) => {
    setCurrentChapter(nextChapterNum);
    currentChapterRef.current = nextChapterNum;
    setScrollRatio(0);
    scrollRatioRef.current = 0;
    pendingScrollRatioRef.current = 0;
    window.scrollTo({ top: 0 });
    persistProgress({ chapterNumber: nextChapterNum, ratio: 0, recordSession: true });
  };

  const handleAddBookmark = async () => {
    const res = await fetch(`/api/books/${bookId}/bookmarks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chapterNumber: currentChapter,
        positionRatio: scrollRatio,
        note: bookmarkNote.trim() || `Chapter ${currentChapter} (${Math.round(scrollRatio * 100)}%)`,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      setData((prev) => (prev ? { ...prev, bookmarks: [json.bookmark, ...prev.bookmarks] } : prev));
      setBookmarkNote("");
      toast("Bookmark saved.", "success");
    }
  };

  const handleDeleteBookmark = async (bookmarkId: number) => {
    const res = await fetch(`/api/books/${bookId}/bookmarks?bookmarkId=${bookmarkId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setData((prev) =>
        prev ? { ...prev, bookmarks: prev.bookmarks.filter((b) => b.id !== bookmarkId) } : prev
      );
      toast("Bookmark removed.", "info");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF6EE] dark:bg-[#0B1322] p-8 flex items-center justify-center">
        <p className="text-sm font-medium">Loading SalinTala Reader...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#FAF6EE] dark:bg-[#0B1322] p-8 max-w-xl mx-auto">
        <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-sm text-red-800 space-y-3">
          <p>{error || "Book unavailable."}</p>
          <Link href="/student/explore" className="inline-block font-semibold underline">
            Return to Explore Books
          </Link>
        </div>
      </div>
    );
  }

  const { book, chapters, bookmarks } = data;

  // EXTERNAL OR PREVIEW HANDOFF MODE (Never fakes reading progress!)
  if (book.reading_type !== "hosted" || chapters.length === 0) {
    const destination = book.reading_url || book.source_url || "#";
    const handleOpenExternal = async () => {
      await persistProgress({ externalOpened: true });
      window.open(destination, "_blank", "noopener,noreferrer");
      toast("External reading window opened. Reading status updated.", "info");
    };

    return (
      <div className="min-h-screen bg-[#FAF6EE] dark:bg-[#0B1322] py-10 px-4">
        <div className="max-w-2xl mx-auto rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-8 shadow-lg space-y-6">
          <Link
            href={`/books/${book.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#526074] dark:text-[#9FB0C7]"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Book Details
          </Link>

          <div className="flex gap-5 items-start">
            <div className="w-28 aspect-[2/3] rounded-xl overflow-hidden shrink-0 shadow">
              <BookCoverImage
                src={book.cover_url}
                title={book.title}
                author={book.author}
                className="w-full h-full"
              />
            </div>
            <div className="space-y-2">
              <span className="inline-block rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 px-3 py-1 text-xs font-bold">
                {book.reading_type === "preview" ? "External Preview" : "External Reading Source"}
              </span>
              <h1 className="font-serif-literary text-2xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                {book.title}
              </h1>
              <p className="text-sm text-[#526074] dark:text-[#9FB0C7]">{book.author}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-4 flex gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-950 dark:text-amber-200 space-y-1">
              <p className="font-bold">You are leaving SALINTALA to read on an external platform.</p>
              <p>
                To respect copyright and archival licensing ({book.copyright_status || "External Platform"}),
                this book opens directly on <strong>{book.source_name || "its official host"}</strong>.
                Chapter-by-chapter progress inside the external site is not fabricated or guessed.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleOpenExternal}
              className="inline-flex items-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] px-6 py-3 text-sm font-bold text-white shadow-sm"
            >
              <ExternalLink className="w-4 h-4" />
              Open Authorized Source
            </button>
            {bookStatus !== "completed" && (
              <button
                type="button"
                onClick={async () => {
                  await persistProgress({ markCompleted: true });
                  toast("Marked as completed externally.", "success");
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] px-5 py-3 text-sm font-semibold"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Mark Completed Externally
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // HOSTED IMMERSIVE READER
  const activeChapter = chapters.find((c) => c.chapter_number === currentChapter) || chapters[0];
  const prevChapter = chapters.find((c) => c.chapter_number === activeChapter.chapter_number - 1);
  const nextChapter = chapters.find((c) => c.chapter_number === activeChapter.chapter_number + 1);

  const themeClasses =
    readerTheme === "dark"
      ? "bg-[#0B1322] text-[#ECE6DA]"
      : readerTheme === "sepia"
        ? "bg-[#F4ECD8] text-[#3B2F23]"
        : "bg-[#FAF6EE] text-[#1D2430]";

  const barClasses =
    readerTheme === "dark"
      ? "bg-[#131E33]/95 border-[#243554] text-[#ECE6DA]"
      : readerTheme === "sepia"
        ? "bg-[#EDE2C8]/95 border-[#D8C8A8] text-[#3B2F23]"
        : "bg-white/95 border-[#E5DCCB] text-[#172030]";

  const fontClass =
    fontSize === "sm"
      ? "text-base"
      : fontSize === "base"
        ? "text-lg"
        : fontSize === "lg"
          ? "text-xl"
          : "text-2xl";

  const leadingClass =
    lineSpacing === "compact"
      ? "leading-relaxed"
      : lineSpacing === "normal"
        ? "leading-loose"
        : lineSpacing === "relaxed"
          ? "leading-[1.9]"
          : "leading-[2.15]";

  const paragraphs = activeChapter.content.split(/\n{2,}/).filter((p) => p.trim().length > 0);

  return (
    <div className={`min-h-screen transition-colors duration-200 ${themeClasses}`}>
      {/* Top Distraction-Free Toolbar */}
      <header className={`sticky top-0 z-30 border-b backdrop-blur-md ${barClasses}`}>
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={`/books/${book.id}`}
              aria-label="Back to book details"
              className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="min-w-0">
              <p className="font-serif-literary text-sm font-bold truncate">{book.title}</p>
              <p className="text-[11px] opacity-75 truncate">
                {activeChapter.title} • {Math.round(progressPercent)}% complete
                {savingIndicator ? ` • ${savingIndicator}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setTocOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-3 py-1.5 text-xs font-semibold"
            >
              <List className="w-4 h-4" />
              <span className="hidden sm:inline">Chapters</span>
            </button>

            <button
              type="button"
              onClick={() => setBookmarksOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-3 py-1.5 text-xs font-semibold"
            >
              <Bookmark className="w-4 h-4" />
              <span className="hidden sm:inline">Bookmarks ({bookmarks.length})</span>
            </button>

            {bookStatus !== "completed" && (
              <button
                type="button"
                onClick={async () => {
                  await persistProgress({ markCompleted: true });
                  toast("Maligayang pagtatapos! Book marked as completed.", "success");
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[#142642] text-white dark:bg-[#C68B2C] dark:text-[#0B1322] px-3 py-1.5 text-xs font-bold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Finish</span>
              </button>
            )}
          </div>
        </div>

        {/* Reading Progress Bar */}
        <div className="h-1 w-full bg-black/10 dark:bg-white/10">
          <div
            className="h-full bg-[#C68B2C] transition-all duration-200"
            style={{ width: `${Math.max(2, Math.round(progressPercent))}%` }}
          />
        </div>
      </header>

      {/* Typography & Theme Controls Strip */}
      <div className={`border-b py-2.5 px-4 ${barClasses}`}>
        <div className="max-w-3xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Type className="w-3.5 h-3.5 opacity-70" />
            <span>Size:</span>
            {(["sm", "base", "lg", "xl"] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontSize(sz)}
                className={`rounded-lg px-2 py-1 font-semibold uppercase ${
                  fontSize === sz ? "bg-[#C68B2C] text-white" : "opacity-70 hover:opacity-100"
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span>Spacing:</span>
            {(["compact", "normal", "relaxed", "wide"] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setLineSpacing(sp)}
                className={`rounded-lg px-2 py-1 font-semibold capitalize ${
                  lineSpacing === sp ? "bg-[#C68B2C] text-white" : "opacity-70 hover:opacity-100"
                }`}
              >
                {sp}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span>Theme:</span>
            {(
              [
                { id: "cream", label: "Light" },
                { id: "sepia", label: "Sepia" },
                { id: "dark", label: "Dark" },
              ] as const
            ).map((th) => (
              <button
                key={th.id}
                type="button"
                onClick={() => setReaderTheme(th.id)}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  readerTheme === th.id ? "bg-[#142642] text-white dark:bg-[#C68B2C] dark:text-[#0B1322]" : "opacity-70 hover:opacity-100"
                }`}
              >
                {th.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table of Contents Drawer */}
      {tocOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setTocOpen(false)} />
          <div className={`relative w-80 max-w-[85vw] h-full overflow-y-auto p-5 shadow-2xl z-10 ${barClasses}`}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-serif-literary text-lg font-bold">Table of Contents</h2>
              <button type="button" onClick={() => setTocOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1.5">
              {chapters.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    switchChapter(ch.chapter_number);
                    setTocOpen(false);
                  }}
                  className={`w-full text-left rounded-xl px-3.5 py-2.5 text-xs transition-colors ${
                    ch.chapter_number === activeChapter.chapter_number
                      ? "bg-[#C68B2C] text-white font-bold"
                      : "hover:bg-black/5 dark:hover:bg-white/10"
                  }`}
                >
                  <p className="font-bold">Chapter {ch.chapter_number}</p>
                  <p className="truncate opacity-90">{ch.title}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bookmarks Drawer */}
      {bookmarksOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-black/50" onClick={() => setBookmarksOpen(false)} />
          <div className={`relative w-80 max-w-[85vw] h-full overflow-y-auto p-5 shadow-2xl z-10 space-y-5 ${barClasses}`}>
            <div className="flex items-center justify-between">
              <h2 className="font-serif-literary text-lg font-bold">Bookmarks</h2>
              <button type="button" onClick={() => setBookmarksOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 border-b border-current/15 pb-4">
              <input
                type="text"
                value={bookmarkNote}
                onChange={(e) => setBookmarkNote(e.target.value)}
                placeholder="Optional bookmark note..."
                className="w-full rounded-xl border border-current/25 bg-transparent px-3 py-2 text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddBookmark}
                className="w-full rounded-xl bg-[#C68B2C] py-2 text-xs font-bold text-white"
              >
                Bookmark Current Position
              </button>
            </div>

            {bookmarks.length === 0 ? (
              <p className="text-xs opacity-75">No bookmarks saved for this book yet.</p>
            ) : (
              <div className="space-y-2.5">
                {bookmarks.map((bm) => (
                  <div key={bm.id} className="rounded-xl border border-current/15 p-3 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentChapter(bm.chapter_number);
                          pendingScrollRatioRef.current = bm.position_ratio;
                          setBookmarksOpen(false);
                        }}
                        className="text-left text-xs font-bold hover:underline"
                      >
                        Chapter {bm.chapter_number} ({Math.round(bm.position_ratio * 100)}%)
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBookmark(bm.id)}
                        aria-label="Delete bookmark"
                        className="opacity-60 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {bm.note && bm.note !== `Chapter ${bm.chapter_number} (${Math.round(bm.position_ratio * 100)}%)` && (
                      <p className="text-xs opacity-85">{bm.note}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Literary Reading Canvas */}
      <article ref={contentRef} className="max-w-3xl mx-auto px-5 sm:px-8 py-10 sm:py-14">
        <div className="mb-8 pb-6 border-b border-current/15 space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-[#C68B2C]">
            Chapter {activeChapter.chapter_number} of {chapters.length} • ~{activeChapter.estimated_minutes} min read
          </p>
          <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold leading-snug">
            {activeChapter.title}
          </h1>
        </div>

        <div className={`font-serif-literary space-y-6 ${fontClass} ${leadingClass}`}>
          {paragraphs.map((para, idx) => (
            <p key={idx} className="whitespace-pre-line">
              {para}
            </p>
          ))}
        </div>

        {/* Chapter Footer Navigation */}
        <div className="mt-14 pt-8 border-t border-current/15 flex flex-wrap items-center justify-between gap-4">
          {prevChapter ? (
            <button
              type="button"
              onClick={() => switchChapter(prevChapter.chapter_number)}
              className="inline-flex items-center gap-2 rounded-xl border border-current/25 px-5 py-3 text-sm font-semibold hover:border-[#C68B2C]"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous Chapter
            </button>
          ) : (
            <div />
          )}

          {nextChapter ? (
            <button
              type="button"
              onClick={() => switchChapter(nextChapter.chapter_number)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#142642] text-white dark:bg-[#C68B2C] dark:text-[#0B1322] px-6 py-3 text-sm font-bold shadow-sm"
            >
              Next Chapter
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                await persistProgress({ markCompleted: true, ratio: 1 });
                toast("Congratulations! You have completed this book.", "success");
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 text-sm font-bold shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              Complete Book
            </button>
          )}
        </div>
      </article>
    </div>
  );
}
