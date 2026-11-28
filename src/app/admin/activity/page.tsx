"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";

interface ActivityRow {
  id: number;
  student_user_id: number;
  student_name: string;
  username: string;
  student_school_id: string | null;
  book_id: number;
  book_title: string;
  genre_name: string;
  status: string;
  progress_percent: number;
  last_read_at: string | null;
  completed_at: string | null;
  updated_at: string;
}

const PROGRESS_STATUS_LABEL: Record<string, string> = {
  want_to_read: "Nais Basahin",
  reading: "Kasalukuyang Binabasa",
  completed: "Tapos Na",
};

export default function AdminStudentActivityPage() {
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [genres, setGenres] = useState<Array<{ slug: string; name: string }>>([]);
  const [books, setBooks] = useState<Array<{ id: number; title: string }>>([]);

  const [genre, setGenre] = useState("all");
  const [bookId, setBookId] = useState("all");
  const [student, setStudent] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/genres")
      .then((r) => r.json())
      .then((d) => setGenres(d.genres || []));
    fetch("/api/admin/books")
      .then((r) => r.json())
      .then((d) => setBooks(d.books || []));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      const params = new URLSearchParams();
      if (genre !== "all") params.set("genre", genre);
      if (bookId !== "all") params.set("bookId", bookId);
      if (student.trim()) params.set("student", student.trim());
      if (from) params.set("from", from);
      if (to) params.set("to", to);

      fetch(`/api/admin/activity?${params.toString()}`)
        .then((r) => r.json())
        .then((d) => setActivities(d.activities || []))
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(t);
  }, [genre, bookId, student, from, to]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            Aktibidad ng Mag-aaral sa Pagbabasa
          </h1>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
            Subaybayan ang mga katayuan ng pagbabasa, porsyento ng progreso, at pagtatapos sa buong
            plataporma.
          </p>
        </div>
        <a
          href="/api/admin/reports?type=activity&format=csv"
          className="inline-flex items-center gap-2 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2.5 text-xs font-bold text-white"
        >
          <Download className="w-4 h-4" /> I-export ang Aktibidad (CSV)
        </a>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input
          type="search"
          value={student}
          onChange={(e) => setStudent(e.target.value)}
          placeholder="Salain ayon sa mag-aaral..."
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3 py-2 text-xs"
        />
        <select
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3 py-2 text-xs"
        >
          <option value="all">Lahat ng Kategorya</option>
          {genres.map((g) => (
            <option key={g.slug} value={g.slug}>
              {g.name}
            </option>
          ))}
        </select>
        <select
          value={bookId}
          onChange={(e) => setBookId(e.target.value)}
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3 py-2 text-xs"
        >
          <option value="all">Lahat ng Aklat</option>
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Petsa mula"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3 py-2 text-xs"
        />
        <input
          type="date"
          aria-label="Petsa hanggang"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3 py-2 text-xs"
        />
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF6EE] dark:bg-[#0E182A] text-xs uppercase text-[#526074] dark:text-[#9FB0C7]">
              <tr>
                <th className="px-4 py-3">Mag-aaral</th>
                <th className="px-4 py-3">Pamagat ng Aklat</th>
                <th className="px-4 py-3">Katayuan</th>
                <th className="px-4 py-3">Progreso</th>
                <th className="px-4 py-3">Huling Aktibidad</th>
                <th className="px-4 py-3">Petsa ng Pagtatapos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7D8] dark:divide-[#243554]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#526074]">
                    Ikinakarga ang aktibidad sa pagbabasa...
                  </td>
                </tr>
              ) : activities.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#526074]">
                    Walang aktibidad sa pagbabasa na tumutugma sa mga napiling panala.
                  </td>
                </tr>
              ) : (
                activities.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/students/${a.student_user_id}`}
                        className="font-bold text-[#142642] dark:text-[#E5A93C] hover:underline"
                      >
                        {a.student_name}
                      </Link>
                      <p className="text-xs text-[#526074]">{a.student_school_id || `@${a.username}`}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{a.book_title}</p>
                      <p className="text-xs text-[#526074]">{a.genre_name}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {PROGRESS_STATUS_LABEL[a.status] || a.status}
                    </td>
                    <td className="px-4 py-3 font-bold">{Math.round(a.progress_percent)}%</td>
                    <td className="px-4 py-3 text-xs text-[#526074]">
                      {new Date((a.last_read_at || a.updated_at) + "Z").toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#526074]">
                      {a.completed_at ? new Date(a.completed_at + "Z").toLocaleDateString() : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
