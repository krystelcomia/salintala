"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, CheckCircle2, Clock, Star, Users } from "lucide-react";
import { TrendLineChart } from "@/components/InteractiveCharts";

interface BookAnalyticsItem {
  id: number;
  title: string;
  author: string;
  genre_name: string;
  reading_type: string;
  started_count: number;
  completed_count: number;
  currently_reading_count: number;
  avg_progress: number;
  sessions_count: number;
  avg_rating: number;
  review_count: number;
}

export default function AdminBookAnalyticsPage() {
  const [books, setBooks] = useState<BookAnalyticsItem[]>([]);
  const [selectedBook, setSelectedBook] = useState<BookAnalyticsItem | null>(null);
  const [selectedBookId, setSelectedBookId] = useState<string>("");
  const [trend, setTrend] = useState<Array<{ date: string; sessions_count: number }>>([]);
  const [readers, setReaders] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const load = (bookId?: string, showLoading = true) => {
    if (showLoading) setLoading(true);
    const qs = bookId ? `?bookId=${bookId}` : "";
    fetch(`/api/admin/analytics${qs}`)
      .then((r) => r.json())
      .then((d) => {
        setBooks(d.books || []);
        setSelectedBook(d.selectedBook || null);
        if (d.selectedBook?.id) setSelectedBookId(String(d.selectedBook.id));
        setTrend(d.activityTrend || []);
        setReaders(d.readerRows || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then((r) => r.json())
      .then((d) => {
        setBooks(d.books || []);
        setSelectedBook(d.selectedBook || null);
        if (d.selectedBook?.id) setSelectedBookId(String(d.selectedBook.id));
        setTrend(d.activityTrend || []);
        setReaders(d.readerRows || []);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            Book Analytics
          </h1>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
            Inspect detailed reader engagement, completion rates, sessions, and ratings per book.
          </p>
        </div>

        <select
          aria-label="Select book for analytics"
          value={selectedBookId}
          onChange={(e) => {
            setSelectedBookId(e.target.value);
            load(e.target.value);
          }}
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-white dark:bg-[#131E33] px-4 py-2.5 text-sm font-semibold min-w-[260px]"
        >
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title} ({b.started_count} readers)
            </option>
          ))}
        </select>
      </div>

      {loading || !selectedBook ? (
        <div className="h-44 rounded-2xl bg-[#EFE7D8] animate-pulse" />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
              <span className="text-xs text-[#526074] flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#C68B2C]" /> Started
              </span>
              <p className="text-2xl font-bold mt-1">{selectedBook.started_count}</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
              <span className="text-xs text-[#526074] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Completed
              </span>
              <p className="text-2xl font-bold mt-1">{selectedBook.completed_count}</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
              <span className="text-xs text-[#526074] flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5 text-[#142642]" /> Reading Now
              </span>
              <p className="text-2xl font-bold mt-1">{selectedBook.currently_reading_count}</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
              <span className="text-xs text-[#526074]">Avg. Progress</span>
              <p className="text-2xl font-bold mt-1">{selectedBook.avg_progress}%</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
              <span className="text-xs text-[#526074] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#C68B2C]" /> Sessions
              </span>
              <p className="text-2xl font-bold mt-1">{selectedBook.sessions_count}</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
              <span className="text-xs text-[#526074] flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-[#C68B2C] text-[#C68B2C]" /> Rating
              </span>
              <p className="text-2xl font-bold mt-1">
                {selectedBook.avg_rating || 0} ({selectedBook.review_count})
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
            <h2 className="font-serif-literary text-lg font-bold">
              Reading Session Trends — {selectedBook.title}
            </h2>
            <TrendLineChart
              data={trend.map((t) => ({ label: t.date, value: t.sessions_count }))}
              unit=" sessions"
              emptyMessage="No student reading sessions recorded for this book yet."
            />
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
            <h2 className="font-serif-literary text-lg font-bold">Student Readers ({readers.length})</h2>
            {readers.length === 0 ? (
              <p className="text-sm text-[#526074]">No students have started this book yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-[#526074] border-b border-[#EFE7D8] dark:border-[#243554]">
                    <tr>
                      <th className="py-2 pr-4">Student</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Progress</th>
                      <th className="py-2 pr-4">Last Position</th>
                      <th className="py-2">Last Active</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7D8] dark:divide-[#243554]">
                    {readers.map((r) => (
                      <tr key={String(r.id)}>
                        <td className="py-2.5 pr-4 font-semibold">
                          {String(r.student_name)} (@{String(r.username)})
                        </td>
                        <td className="py-2.5 pr-4 text-xs capitalize">
                          {String(r.status).replace("_", " ")}
                        </td>
                        <td className="py-2.5 pr-4 font-bold">{Math.round(Number(r.progress_percent))}%</td>
                        <td className="py-2.5 pr-4 text-xs">{String(r.last_position_label || "—")}</td>
                        <td className="py-2.5 text-xs text-[#526074]">
                          {r.last_read_at ? new Date(String(r.last_read_at) + "Z").toLocaleString() : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
