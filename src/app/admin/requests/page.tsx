"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Globe2, CheckCircle2, ExternalLink } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

interface AdminRequestRow {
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
  student_name: string;
  student_username: string;
  student_email: string;
  student_school_id: string | null;
  created_at: string;
}

export default function AdminRequestsPage() {
  const { toast } = useToast();
  const [requests, setRequests] = useState<AdminRequestRow[]>([]);
  const [books, setBooks] = useState<Array<{ id: number; title: string }>>([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const [draftStatuses, setDraftStatuses] = useState<Record<number, string>>({});
  const [draftResponses, setDraftResponses] = useState<Record<number, string>>({});
  const [draftLinkedBooks, setDraftLinkedBooks] = useState<Record<number, string>>({});

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (statusFilter !== "all") params.set("status", statusFilter);
    fetch(`/api/admin/requests?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        const list = (d.requests || []) as AdminRequestRow[];
        setRequests(list);
        const sMap: Record<number, string> = {};
        const rMap: Record<number, string> = {};
        const bMap: Record<number, string> = {};
        for (const req of list) {
          sMap[req.id] = req.status;
          rMap[req.id] = req.admin_response || "";
          bMap[req.id] = req.linked_book_id ? String(req.linked_book_id) : "";
        }
        setDraftStatuses(sMap);
        setDraftResponses(rMap);
        setDraftLinkedBooks(bMap);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch("/api/admin/books")
      .then((r) => r.json())
      .then((d) => setBooks(d.books || []));
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, statusFilter]);

  const handleSave = async (reqId: number) => {
    const res = await fetch(`/api/admin/requests/${reqId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: draftStatuses[reqId],
        adminResponse: draftResponses[reqId],
        linkedBookId: draftLinkedBooks[reqId] ? Number(draftLinkedBooks[reqId]) : null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Hindi ma-update ang hiling.", "error");
      return;
    }
    toast("Na-update ang hiling na aklat at naabisuhan ang mag-aaral.", "success");
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
          Pamamahala ng mga Hiling na Aklat
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
          Suriin ang mga mungkahi ng mag-aaral, maghanap ng beripikadong pinagmulan online, at
          abisuhan ang mga humiling.
        </p>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 flex flex-wrap gap-3">
        <div className="flex-1 min-w-[240px] relative">
          <Search className="w-4 h-4 text-[#526074] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Maghanap ng hiling ayon sa pamagat, may-akda, kategorya, o mag-aaral..."
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
        >
          <option value="all">Lahat ng Katayuan</option>
          <option value="pending">Nakabinbin</option>
          <option value="under_review">Sinusuri</option>
          <option value="approved">Naaprubahan</option>
          <option value="added_to_library">Idinagdag sa Aklatan</option>
          <option value="rejected">Tinanggihan</option>
        </select>
      </div>

      {loading ? (
        <div className="h-44 rounded-2xl bg-[#EFE7D8] animate-pulse" />
      ) : requests.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-10 text-center text-sm text-[#526074]">
          Walang hiling na aklat mula sa mag-aaral na tumutugma sa iyong panala.
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <div
              key={req.id}
              className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <span className="text-xs font-bold uppercase text-[#B4781A] dark:text-[#E5A93C]">
                    {req.genre_name} • Hiling #{req.id}
                  </span>
                  <h2 className="font-serif-literary text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                    {req.title}
                  </h2>
                  <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">
                    May-akda: {req.author || "Hindi tinukoy"} • Hiniling ni{" "}
                    <strong>{req.student_name}</strong> (@{req.student_username}, ID:{" "}
                    {req.student_school_id || "—"})
                  </p>
                </div>

                <Link
                  href={`/admin/discover?q=${encodeURIComponent(`${req.title} ${req.author || ""}`.trim())}&requestId=${req.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C68B2C] px-4 py-2 text-xs font-bold text-[#0B1322]"
                >
                  <Globe2 className="w-3.5 h-3.5" /> Maghanap Online at Idagdag
                </Link>
              </div>

              <div className="rounded-xl bg-[#FAF6EE] dark:bg-[#0E182A] p-4 text-sm space-y-1.5">
                <p>
                  <strong>Dahilan:</strong> {req.reason}
                </p>
                {req.additional_message && (
                  <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">
                    <strong>Mga Tala:</strong> {req.additional_message}
                  </p>
                )}
                {req.source_url && (
                  <a
                    href={req.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#142642] dark:text-[#E5A93C] hover:underline"
                  >
                    Iminungkahing URL ng Mag-aaral <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="grid md:grid-cols-12 gap-3 items-end">
                <div className="md:col-span-3">
                  <label className="block text-[11px] font-bold uppercase mb-1">Katayuan</label>
                  <select
                    value={draftStatuses[req.id] || req.status}
                    onChange={(e) => setDraftStatuses({ ...draftStatuses, [req.id]: e.target.value })}
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3 py-2 text-xs"
                  >
                    <option value="pending">Nakabinbin</option>
                    <option value="under_review">Sinusuri</option>
                    <option value="approved">Naaprubahan</option>
                    <option value="added_to_library">Idinagdag sa Aklatan</option>
                    <option value="rejected">Tinanggihan</option>
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="block text-[11px] font-bold uppercase mb-1">
                    Iugnay sa Aklat sa Aklatan (opsyonal)
                  </label>
                  <select
                    value={draftLinkedBooks[req.id] || ""}
                    onChange={(e) => setDraftLinkedBooks({ ...draftLinkedBooks, [req.id]: e.target.value })}
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3 py-2 text-xs"
                  >
                    <option value="">— Hindi pa nakaugnay —</option>
                    {books.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label className="block text-[11px] font-bold uppercase mb-1">
                    Paliwanag ng Tagapangasiwa
                  </label>
                  <input
                    type="text"
                    value={draftResponses[req.id] || ""}
                    onChange={(e) => setDraftResponses({ ...draftResponses, [req.id]: e.target.value })}
                    placeholder="Magdagdag ng tugon sa mag-aaral..."
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3 py-2 text-xs"
                  />
                </div>

                <div className="md:col-span-2">
                  <button
                    type="button"
                    onClick={() => handleSave(req.id)}
                    className="w-full inline-flex items-center justify-center gap-1 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] py-2 text-xs font-bold text-white"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> I-save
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
