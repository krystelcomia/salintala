"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BookPlus, Send, ExternalLink, ArrowRight } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

interface BookRequestRow {
  id: number;
  title: string;
  author: string;
  genre_name: string;
  source_url: string;
  reason: string;
  additional_message: string;
  status: "pending" | "under_review" | "approved" | "added_to_library" | "rejected";
  admin_response: string;
  linked_book_id: number | null;
  linked_book_title: string | null;
  created_at: string;
  updated_at: string;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300" },
  under_review: { label: "Under Review", cls: "bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-300" },
  approved: { label: "Approved", cls: "bg-indigo-100 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300" },
  added_to_library: {
    label: "Added to Library",
    cls: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  rejected: { label: "Rejected", cls: "bg-red-100 text-red-900 dark:bg-red-950/60 dark:text-red-300" },
};

export default function RequestBookPage() {
  const { toast } = useToast();
  const [genres, setGenres] = useState<Array<{ slug: string; name: string }>>([]);
  const [requests, setRequests] = useState<BookRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: "",
    author: "",
    genreName: "Nobela",
    sourceUrl: "",
    reason: "",
    additionalMessage: "",
  });

  const loadRequests = () => {
    fetch("/api/student/requests")
      .then((r) => r.json())
      .then((d) => setRequests(d.requests || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch("/api/genres")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.genres)) setGenres(d.genres);
      });
    loadRequests();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/student/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Unable to submit request.", "error");
        return;
      }
      toast("Book request submitted! Administrators have been notified.", "success");
      setForm({
        title: "",
        author: "",
        genreName: "Nobela",
        sourceUrl: "",
        reason: "",
        additionalMessage: "",
      });
      loadRequests();
    } catch {
      toast("Network error while submitting request.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
          Request a Book
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
          Can&apos;t find a Filipino novel, poem, or reference material? Suggest it here for Admin verification.
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Request Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4 h-fit shadow-xs"
        >
          <div className="flex items-center gap-2 mb-1">
            <BookPlus className="w-5 h-5 text-[#C68B2C]" />
            <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
              New Book Request
            </h2>
          </div>

          <div>
            <label htmlFor="req-title" className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
              Book Title *
            </label>
            <input
              id="req-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Nena at Neneng"
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="req-author" className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
                Author (if known)
              </label>
              <input
                id="req-author"
                type="text"
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                placeholder="e.g., Valeriano Hernandez Peña"
                className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="req-genre" className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
                Genre *
              </label>
              <select
                id="req-genre"
                value={form.genreName}
                onChange={(e) => setForm({ ...form, genreName: e.target.value })}
                className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
              >
                {genres.length > 0 ? (
                  genres.map((g) => (
                    <option key={g.slug} value={g.name}>
                      {g.name}
                    </option>
                  ))
                ) : (
                  <option value="Nobela">Nobela</option>
                )}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="req-url" className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
              Source URL (optional)
            </label>
            <input
              id="req-url"
              type="url"
              value={form.sourceUrl}
              onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
              placeholder="https://archive.org/details/..."
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="req-reason" className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
              Reason for Requesting *
            </label>
            <textarea
              id="req-reason"
              required
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Explain why this book would help your studies or fellow Filipino literature readers..."
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="req-msg" className="block text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7] mb-1">
              Additional Message or Suggestion
            </label>
            <textarea
              id="req-msg"
              rows={2}
              value={form.additionalMessage}
              onChange={(e) => setForm({ ...form, additionalMessage: e.target.value })}
              placeholder="Specific edition, translator, or notes for the librarian..."
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] py-3 text-sm font-bold text-white transition-colors disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting ? "Submitting..." : "Submit Book Request"}
          </button>
        </form>

        {/* Request Status Tracker */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-serif-literary text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            My Submitted Requests ({requests.length})
          </h2>

          {loading ? (
            <div className="h-40 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842] animate-pulse" />
          ) : requests.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-dashed border-[#D7CBB8] dark:border-[#2C4266] p-8 text-center text-sm text-[#526074] dark:text-[#9FB0C7]">
              You haven&apos;t submitted any book requests yet.
            </div>
          ) : (
            <div className="space-y-4">
              {requests.map((req) => {
                const badge = STATUS_BADGE[req.status] || STATUS_BADGE.pending;
                return (
                  <div
                    key={req.id}
                    className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-5 space-y-3 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#B4781A] dark:text-[#E5A93C]">
                          {req.genre_name}
                        </span>
                        <h3 className="font-serif-literary text-lg font-bold text-[#172030] dark:text-[#F4EFE6]">
                          {req.title}
                        </h3>
                        {req.author && (
                          <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">by {req.author}</p>
                        )}
                      </div>
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>

                    <p className="text-sm text-[#39485E] dark:text-[#C5D1E2]">{req.reason}</p>

                    {req.source_url && (
                      <a
                        href={req.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#142642] dark:text-[#E5A93C] hover:underline"
                      >
                        Suggested Source <ExternalLink className="w-3 h-3" />
                      </a>
                    )}

                    {req.admin_response && (
                      <div className="rounded-xl bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#243554] p-3 text-xs space-y-1">
                        <p className="font-bold text-[#142642] dark:text-[#E5A93C]">
                          Administrator Response:
                        </p>
                        <p className="text-[#39485E] dark:text-[#C5D1E2]">{req.admin_response}</p>
                      </div>
                    )}

                    {req.linked_book_id && (
                      <Link
                        href={`/books/${req.linked_book_id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white"
                      >
                        Read &ldquo;{req.linked_book_title || req.title}&rdquo; Now{" "}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}

                    <p className="text-[11px] text-[#526074] dark:text-[#9FB0C7]">
                      Submitted {new Date(req.created_at + "Z").toLocaleDateString()}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
