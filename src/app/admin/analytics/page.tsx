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

const PROGRESS_STATUS_LABEL: Record<string, string> = {
  want_to_read: "Nais Basahin",
  reading: "Kasalukuyang Binabasa",
  completed: "Tapos Na",
};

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
            Analitika ng mga Aklat
          </h1>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
            Suriin ang detalyadong pakikilahok ng mga mambabasa, antas ng pagtatapos, mga sesyon, at
            marka bawat aklat.
          </p>
        </div>

        <select
          aria-label="Pumili ng aklat para sa analitika"
          value={selectedBookId}
          onChange={(e) => {
            setSelectedBookId(e.target.value);
            load(e.target.value);
          }}
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-white dark:bg-[#131E33] px-4 py-2.5 text-sm font-semibold min-w-[260px]"
        >
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title} ({b.started_count} mambabasa)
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
                <Users className="w-3.5 h-3.5 text-[#C68B2C]" /> Nagsimula
              </span>
              <p className="text-2xl font-bold mt-1">{selectedBook.started_count}</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
              <span className="text-xs text-[#526074] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Nakatapos
              </span>
              <p className="text-2xl font-bold mt-1">{selectedBook.completed_count}</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
              <span className="text-xs text-[#526074] flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5 text-[#142642]" /> Binabasa Ngayon
              </span>
              <p className="text-2xl font-bold mt-1">{selectedBook.currently_reading_count}</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
              <span className="text-xs text-[#526074]">Karaniwang Progreso</span>
              <p className="text-2xl font-bold mt-1">{selectedBook.avg_progress}%</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
              <span className="text-xs text-[#526074] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#C68B2C]" /> Mga Sesyon
              </span>
              <p className="text-2xl font-bold mt-1">{selectedBook.sessions_count}</p>
            </div>
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
              <span className="text-xs text-[#526074] flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-[#C68B2C] text-[#C68B2C]" /> Marka
              </span>
              <p className="text-2xl font-bold mt-1">
                {selectedBook.avg_rating || 0} ({selectedBook.review_count})
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
            <h2 className="font-serif-literary text-lg font-bold">
              Daloy ng Sesyon ng Pagbabasa — {selectedBook.title}
            </h2>
            <TrendLineChart
              data={trend.map((t) => ({ label: t.date, value: t.sessions_count }))}
              unit=" sesyon"
              emptyMessage="Wala pang naitalang sesyon ng pagbabasa ng mga mag-aaral para sa aklat na ito."
            />
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
            <h2 className="font-serif-literary text-lg font-bold">
              Mga Mambabasang Mag-aaral ({readers.length})
            </h2>
            {readers.length === 0 ? (
              <p className="text-sm text-[#526074]">
                Wala pang mag-aaral na nagsimulang magbasa ng aklat na ito.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase text-[#526074] border-b border-[#EFE7D8] dark:border-[#243554]">
                    <tr>
                      <th className="py-2 pr-4">Mag-aaral</th>
                      <th className="py-2 pr-4">Katayuan</th>
                      <th className="py-2 pr-4">Progreso</th>
                      <th className="py-2 pr-4">Huling Posisyon</th>
                      <th className="py-2">Huling Aktibo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7D8] dark:divide-[#243554]">
                    {readers.map((r) => {
                      const st = String(r.status || "");
                      return (
                        <tr key={String(r.id)}>
                          <td className="py-2.5 pr-4 font-semibold">
                            {String(r.student_name)} (@{String(r.username)})
                          </td>
                          <td className="py-2.5 pr-4 text-xs">
                            {PROGRESS_STATUS_LABEL[st] || st}
                          </td>
                          <td className="py-2.5 pr-4 font-bold">
                            {Math.round(Number(r.progress_percent))}%
                          </td>
                          <td className="py-2.5 pr-4 text-xs">
                            {String(r.last_position_label || "—")}
                          </td>
                          <td className="py-2.5 text-xs text-[#526074]">
                            {r.last_read_at
                              ? new Date(String(r.last_read_at) + "Z").toLocaleString()
                              : "—"}
                          </td>
                        </tr>
                      );
                    })}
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
