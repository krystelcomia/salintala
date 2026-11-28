"use client";

import React, { useEffect, useState } from "react";
import { Eye, EyeOff, Search, Star, Trash2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

interface ReviewModRow {
  id: number;
  rating: number;
  comment: string;
  is_hidden: number;
  hidden_reason: string;
  student_name: string;
  username: string;
  book_title: string;
  created_at: string;
}

export default function AdminReviewsModerationPage() {
  const { toast } = useToast();
  const [reviews, setReviews] = useState<ReviewModRow[]>([]);
  const [q, setQ] = useState("");
  const [visibility, setVisibility] = useState("all");
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (visibility !== "all") params.set("visibility", visibility);
    fetch(`/api/admin/reviews?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setReviews(d.reviews || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [q, visibility]);

  const toggleHide = async (rev: ReviewModRow) => {
    const hideNext = !rev.is_hidden;
    const reason = hideNext
      ? window.prompt("Reason for hiding this review:", "Violates community guidelines") || "Moderated by Admin"
      : "";
    const res = await fetch(`/api/admin/reviews/${rev.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isHidden: hideNext, reason }),
    });
    if (res.ok) {
      toast(hideNext ? "Review hidden from public view." : "Review restored.", "success");
      load();
    }
  };

  const deleteReview = async (revId: number) => {
    if (!window.confirm("Permanently delete this review?")) return;
    const res = await fetch(`/api/admin/reviews/${revId}`, { method: "DELETE" });
    if (res.ok) {
      toast("Review deleted.", "info");
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
          Reviews and Comments Moderation
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
          Inspect student reviews and hide or remove inappropriate comments.
        </p>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 flex flex-wrap gap-3">
        <div className="flex-1 min-w-[240px] relative">
          <Search className="w-4 h-4 text-[#526074] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by book, student, or comment..."
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          value={visibility}
          onChange={(e) => setVisibility(e.target.value)}
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
        >
          <option value="all">All Reviews</option>
          <option value="visible">Visible Only</option>
          <option value="hidden">Hidden Only</option>
        </select>
      </div>

      {loading ? (
        <div className="h-44 rounded-2xl bg-[#EFE7D8] animate-pulse" />
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-10 text-center text-sm text-[#526074]">
          No student reviews found.
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className={`rounded-2xl border p-5 space-y-2 ${
                rev.is_hidden
                  ? "bg-red-50/60 dark:bg-red-950/20 border-red-200 dark:border-red-900"
                  : "bg-white dark:bg-[#131E33] border-[#E5DCCB] dark:border-[#243554]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-serif-literary font-bold text-base">{rev.book_title}</span>
                  <span className="text-xs text-[#526074] ml-2">
                    by {rev.student_name} (@{rev.username})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-bold">
                    <Star className="w-3.5 h-3.5 fill-[#C68B2C] text-[#C68B2C]" /> {rev.rating}/5
                  </span>
                  {rev.is_hidden === 1 && (
                    <span className="rounded-full bg-red-100 text-red-900 px-2.5 py-0.5 text-[11px] font-bold">
                      Hidden
                    </span>
                  )}
                </div>
              </div>
              <p className="text-sm text-[#39485E] dark:text-[#D3DFEE]">{rev.comment}</p>
              {rev.hidden_reason && (
                <p className="text-xs text-red-700 dark:text-red-300">
                  Moderation note: {rev.hidden_reason}
                </p>
              )}
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-[#526074]">
                  Posted {new Date(rev.created_at + "Z").toLocaleString()}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => toggleHide(rev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5DCCB] dark:border-[#2C4266] px-3 py-1.5 text-xs font-semibold"
                  >
                    {rev.is_hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {rev.is_hidden ? "Restore" : "Hide"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteReview(rev.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 text-red-700 px-3 py-1.5 text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
