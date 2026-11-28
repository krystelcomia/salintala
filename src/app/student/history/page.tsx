"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Bookmark, ArrowRight } from "lucide-react";
import { formatReadingDuration } from "@/lib/sanitize";

interface SessionItem {
  id: number;
  book_id: number;
  book_title: string;
  book_author: string;
  genre_name: string;
  reading_type: string;
  chapter_title: string | null;
  chapter_number: number | null;
  ended_at: string;
  duration_seconds: number;
  progress_after: number;
}

interface BookmarkItem {
  id: number;
  book_id: number;
  book_title: string;
  book_author: string;
  chapter_number: number;
  chapter_title: string | null;
  position_ratio: number;
  note: string;
  excerpt: string;
  created_at: string;
}

export default function ReadingHistoryPage() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/student/history")
      .then((r) => r.json())
      .then((d) => {
        setSessions(d.sessions || []);
        setBookmarks(d.bookmarks || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
          Kasaysayan ng Pagbabasa at Mga Bookmark
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
          Ang iyong pribadong talaan ng mga sesyon ng pagbabasa at mga naka-save na bookmark.
        </p>
      </div>

      {loading ? (
        <div className="h-44 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842] animate-pulse" />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Talaan ng mga Sesyon */}
          <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#C68B2C]" />
              <h2 className="font-serif-literary text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                Kamakailang Mga Sesyon ng Pagbabasa
              </h2>
            </div>

            {sessions.length === 0 ? (
              <p className="text-sm text-[#526074] dark:text-[#9FB0C7] py-6">
                Wala pang naitalang sesyon ng pagbabasa. Magbukas ng aklat upang masimulan ang
                pagsubaybay sa iyong kasaysayan.
              </p>
            ) : (
              <div className="divide-y divide-[#EFE7D8] dark:divide-[#243554]">
                {sessions.map((s) => (
                  <div key={s.id} className="py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <Link
                        href={`/books/${s.book_id}`}
                        className="font-serif-literary text-sm font-bold text-[#142642] dark:text-[#FAF6EE] hover:underline line-clamp-1"
                      >
                        {s.book_title}
                      </Link>
                      <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">
                        {s.chapter_title ||
                          (s.chapter_number ? `Kabanata ${s.chapter_number}` : s.genre_name)}{" "}
                        • {new Date(s.ended_at + "Z").toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-bold text-[#142642] dark:text-[#E5A93C]">
                        {s.duration_seconds > 0
                          ? formatReadingDuration(s.duration_seconds)
                          : "Binuksan"}
                      </p>
                      {s.reading_type === "hosted" && (
                        <p className="text-[11px] text-[#526074] dark:text-[#9FB0C7]">
                          {Math.round(s.progress_after)}% progreso
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Mga Naka-save na Bookmark */}
          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Bookmark className="w-5 h-5 text-[#C68B2C]" />
              <h2 className="font-serif-literary text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                Mga Naka-save na Bookmark
              </h2>
            </div>

            {bookmarks.length === 0 ? (
              <p className="text-sm text-[#526074] dark:text-[#9FB0C7] py-6">
                Wala pang naka-save na bookmark. I-click ang &ldquo;Mga Bookmark&rdquo; habang
                nagbabasa ng anumang kabanata.
              </p>
            ) : (
              <div className="space-y-3">
                {bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="rounded-xl bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#243554] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-serif-literary text-sm font-bold text-[#142642] dark:text-[#FAF6EE] line-clamp-1">
                        {bm.book_title}
                      </p>
                      <Link
                        href={`/read/${bm.book_id}?chapter=${bm.chapter_number}&ratio=${bm.position_ratio}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#B4781A] dark:text-[#E5A93C] shrink-0"
                      >
                        Pumunta <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                    <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">
                      {bm.chapter_title || `Kabanata ${bm.chapter_number}`} (
                      {Math.round(bm.position_ratio * 100)}%)
                    </p>
                    {bm.note && (
                      <p className="text-xs italic text-[#172030] dark:text-[#F4EFE6]">
                        &ldquo;{bm.note}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
