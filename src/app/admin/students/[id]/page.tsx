"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, BookOpen, CheckCircle2, Clock, Star } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { formatReadingDuration } from "@/lib/sanitize";

interface StudentDetailPayload {
  student: {
    id: number;
    full_name: string;
    student_id: string | null;
    email: string;
    username: string;
    status: "active" | "deactivated" | "restricted";
    restriction_reason: string;
    bio: string;
    last_login_at: string | null;
    created_at: string;
  };
  readingProgress: Array<{
    id: number;
    book_id: number;
    book_title: string;
    book_author: string;
    genre_name: string;
    status: string;
    progress_percent: number;
    total_reading_seconds: number;
    last_position_label: string;
    last_read_at: string | null;
  }>;
  sessions: Array<{
    id: number;
    book_title: string;
    chapter_title: string | null;
    duration_seconds: number;
    ended_at: string;
  }>;
  reviews: Array<{
    id: number;
    book_title: string;
    rating: number;
    comment: string;
    is_hidden: number;
    created_at: string;
  }>;
  requests: Array<{
    id: number;
    title: string;
    status: string;
    created_at: string;
  }>;
}

export default function StudentProfileAnalyticsPage() {
  const { toast } = useToast();
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<StudentDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    fetch(`/api/admin/students/${params.id}`)
      .then((r) => r.json())
      .then((d) => setData(d.error ? null : d))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, [params.id]);

  const changeStatus = async (status: "active" | "restricted" | "deactivated") => {
    const reason =
      status === "active"
        ? ""
        : window.prompt(`Reason for setting status to ${status}:`, data?.student.restriction_reason || "") || "";
    const res = await fetch(`/api/admin/students/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, restrictionReason: reason }),
    });
    if (res.ok) {
      toast(`Account updated to ${status}.`, "success");
      load();
    }
  };

  if (loading) return <div className="h-60 rounded-2xl bg-[#EFE7D8] animate-pulse" />;
  if (!data) return <div className="text-sm text-red-600">Student profile not found.</div>;

  const { student, readingProgress, sessions, reviews, requests } = data;
  const totalSeconds = readingProgress.reduce((s, r) => s + (r.total_reading_seconds || 0), 0);
  const completedCount = readingProgress.filter((r) => r.status === "completed").length;
  const ongoingCount = readingProgress.filter((r) => r.status === "reading").length;

  return (
    <div className="space-y-6">
      <Link
        href="/admin/students"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#526074] hover:text-[#142642]"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Student Management
      </Link>

      <div className="rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <h1 className="font-serif-literary text-2xl font-bold text-[#142642] dark:text-[#FAF6EE]">
              {student.full_name}
            </h1>
            <span className="rounded-full bg-[#F3ECE0] dark:bg-[#1E2E4A] px-3 py-0.5 text-xs font-bold uppercase">
              {student.status}
            </span>
          </div>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7]">
            @{student.username} • {student.email} • ID: {student.student_id || "—"}
          </p>
          <p className="text-xs text-[#526074]">
            Registered: {new Date(student.created_at + "Z").toLocaleDateString()} • Last login:{" "}
            {student.last_login_at ? new Date(student.last_login_at + "Z").toLocaleString() : "Never"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => changeStatus("active")}
            className="rounded-xl border border-emerald-400 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
          >
            Activate
          </button>
          <button
            type="button"
            onClick={() => changeStatus("restricted")}
            className="rounded-xl border border-amber-400 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"
          >
            Restrict
          </button>
          <button
            type="button"
            onClick={() => changeStatus("deactivated")}
            className="rounded-xl border border-red-400 px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300"
          >
            Deactivate
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
          <span className="text-xs text-[#526074] flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-[#C68B2C]" /> Currently Reading
          </span>
          <p className="text-2xl font-bold mt-1">{ongoingCount}</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
          <span className="text-xs text-[#526074] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Completed Books
          </span>
          <p className="text-2xl font-bold mt-1">{completedCount}</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
          <span className="text-xs text-[#526074] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#142642]" /> Total Reading Time
          </span>
          <p className="text-2xl font-bold mt-1">{formatReadingDuration(totalSeconds)}</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4">
          <span className="text-xs text-[#526074] flex items-center gap-1.5">
            <Star className="w-3.5 h-3.5 text-[#C68B2C]" /> Reviews / Requests
          </span>
          <p className="text-2xl font-bold mt-1">
            {reviews.length} / {requests.length}
          </p>
        </div>
      </div>

      {/* Reading Progress */}
      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
        <h2 className="font-serif-literary text-lg font-bold">Reading Activity & Progress</h2>
        {readingProgress.length === 0 ? (
          <p className="text-sm text-[#526074]">This student has not started any books yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-[#526074] border-b border-[#EFE7D8] dark:border-[#243554]">
                <tr>
                  <th className="py-2.5 pr-4">Book</th>
                  <th className="py-2.5 pr-4">Genre</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Progress</th>
                  <th className="py-2.5 pr-4">Position</th>
                  <th className="py-2.5">Last Activity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7D8] dark:divide-[#243554]">
                {readingProgress.map((rp) => (
                  <tr key={rp.id}>
                    <td className="py-3 pr-4 font-semibold">{rp.book_title}</td>
                    <td className="py-3 pr-4 text-xs">{rp.genre_name}</td>
                    <td className="py-3 pr-4 text-xs capitalize">{rp.status.replace("_", " ")}</td>
                    <td className="py-3 pr-4 font-bold">{Math.round(rp.progress_percent)}%</td>
                    <td className="py-3 pr-4 text-xs text-[#526074]">{rp.last_position_label || "—"}</td>
                    <td className="py-3 text-xs text-[#526074]">
                      {rp.last_read_at ? new Date(rp.last_read_at + "Z").toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Student Reviews */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-3">
          <h2 className="font-serif-literary text-lg font-bold">Student Reviews ({reviews.length})</h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-[#526074]">No reviews written yet.</p>
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="rounded-xl bg-[#FAF6EE] dark:bg-[#0E182A] p-3 text-xs space-y-1">
                <div className="flex justify-between font-bold">
                  <span>{r.book_title}</span>
                  <span>{r.rating}/5 ★</span>
                </div>
                <p className="text-[#39485E] dark:text-[#C5D1E2]">{r.comment}</p>
              </div>
            ))
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-3">
          <h2 className="font-serif-literary text-lg font-bold">Recent Sessions ({sessions.length})</h2>
          {sessions.length === 0 ? (
            <p className="text-sm text-[#526074]">No reading sessions recorded.</p>
          ) : (
            sessions.slice(0, 10).map((s) => (
              <div key={s.id} className="flex justify-between text-xs py-1.5 border-b border-[#EFE7D8] dark:border-[#243554]">
                <span className="font-semibold">{s.book_title}</span>
                <span className="text-[#526074]">
                  {formatReadingDuration(s.duration_seconds)} • {new Date(s.ended_at + "Z").toLocaleDateString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
