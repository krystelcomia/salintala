"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Star,
  Sparkles,
  CheckCircle2,
  Eye,
  Pencil,
  Trash2,
  Upload,
  ShieldCheck,
  X,
} from "lucide-react";
import { BookCoverImage } from "@/components/BookCoverImage";
import { useToast } from "@/components/ToastProvider";

interface AdminBookRow {
  id: number;
  title: string;
  author: string;
  description: string;
  synopsis: string;
  keywords: string;
  genre_id: number;
  genre_slug: string;
  genre_name: string;
  cover_url: string;
  publication_year: number | null;
  language: string;
  reading_type: "hosted" | "external" | "preview";
  publication_status: "published" | "draft" | "archived";
  is_featured: number;
  chapter_count: number;
  readers_count: number;
  avg_rating: number;
  source_name: string;
  source_url: string;
  reading_url: string;
  copyright_status: string;
  license_info: string;
}

export default function AdminBooksPage() {
  const { toast } = useToast();
  const [books, setBooks] = useState<AdminBookRow[]>([]);
  const [genres, setGenres] = useState<Array<{ id: number; slug: string; name: string }>>([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: "",
    author: "",
    genreSlug: "nobela",
    description: "",
    synopsis: "",
    keywords: "",
    coverUrl: "",
    publicationYear: "",
    language: "Tagalog",
    readingType: "hosted" as "hosted" | "external" | "preview",
    publicationStatus: "published" as "published" | "draft" | "archived",
    isFeatured: false,
    sourceName: "SalinTala Direct / Verified Archive",
    sourceUrl: "",
    readingUrl: "",
    copyrightStatus: "Public Domain",
    licenseInfo: "Public Domain / Authorized Educational Use",
    rawContent: "",
  });

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (statusFilter !== "all") params.set("status", statusFilter);
    fetch(`/api/admin/books?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setBooks(d.books || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch("/api/genres")
      .then((r) => r.json())
      .then((d) => setGenres(d.genres || []));
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [q, statusFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      title: "",
      author: "",
      genreSlug: "nobela",
      description: "",
      synopsis: "",
      keywords: "",
      coverUrl: "",
      publicationYear: "",
      language: "Tagalog",
      readingType: "hosted",
      publicationStatus: "published",
      isFeatured: false,
      sourceName: "SalinTala Authorized Archive",
      sourceUrl: "",
      readingUrl: "",
      copyrightStatus: "Public Domain",
      licenseInfo: "Public Domain / Authorized Educational Use",
      rawContent: "",
    });
    setModalOpen(true);
  };

  const openEditModal = async (book: AdminBookRow) => {
    setEditingId(book.id);
    setForm({
      title: book.title,
      author: book.author,
      genreSlug: book.genre_slug,
      description: book.description,
      synopsis: book.synopsis,
      keywords: book.keywords || "",
      coverUrl: book.cover_url,
      publicationYear: book.publication_year ? String(book.publication_year) : "",
      language: book.language,
      readingType: book.reading_type,
      publicationStatus: book.publication_status,
      isFeatured: Boolean(book.is_featured),
      sourceName: book.source_name || "",
      sourceUrl: book.source_url || "",
      readingUrl: book.reading_url || "",
      copyrightStatus: book.copyright_status || "",
      licenseInfo: book.license_info || "",
      rawContent: "",
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (file: File, kind: "cover" | "text") => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("kind", kind);
    const res = await fetch("/api/admin/books/upload", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      toast(data.error || "Upload failed.", "error");
      return;
    }
    if (kind === "cover") {
      setForm((prev) => ({ ...prev, coverUrl: data.url }));
      toast("Cover uploaded.", "success");
    } else {
      setForm((prev) => ({ ...prev, rawContent: data.textContent }));
      toast("Authorized book text loaded into chapters editor.", "success");
    }
  };

  const handleVerifyUrls = async () => {
    setVerifying(true);
    try {
      const res = await fetch("/api/admin/books/verify-source", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceUrl: form.sourceUrl || form.readingUrl,
          readingUrl: form.readingUrl || form.sourceUrl,
          coverUrl: form.coverUrl,
        }),
      });
      const data = await res.json();
      toast(data.message || "Checked URLs.", data.valid ? "success" : "error");
    } finally {
      setVerifying(false);
    }
  };

  const handleSaveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingId ? `/api/admin/books/${editingId}` : "/api/admin/books";
      const method = editingId ? "PATCH" : "POST";
      const payload: Record<string, unknown> = {
        ...form,
        publicationYear: form.publicationYear ? Number(form.publicationYear) : null,
      };
      if (editingId && !form.rawContent.trim()) {
        delete payload.rawContent;
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Failed to save book.", "error");
        return;
      }
      toast(editingId ? "Book updated!" : "Book saved to SalinTala!", "success");
      setModalOpen(false);
      load();
    } finally {
      setSaving(false);
    }
  };

  const quickToggle = async (book: AdminBookRow, updates: Record<string, unknown>) => {
    const res = await fetch(`/api/admin/books/${book.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    });
    if (res.ok) {
      toast("Book updated.", "success");
      load();
    }
  };

  const deleteBook = async (book: AdminBookRow) => {
    if (!window.confirm(`Remove "${book.title}" permanently from SalinTala?`)) return;
    const res = await fetch(`/api/admin/books/${book.id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Book removed.", "info");
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            Book Management
          </h1>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
            Add, edit, upload covers or authorized text, preview, publish, and feature books.
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link
            href="/admin/discover"
            className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-white dark:bg-[#131E33] px-4 py-2.5 text-xs font-semibold"
          >
            Discover Online
          </Link>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2.5 text-xs font-bold text-white"
          >
            <Plus className="w-4 h-4" /> Add Manual Book
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 flex flex-wrap gap-3">
        <div className="flex-1 min-w-[240px] relative">
          <Search className="w-4 h-4 text-[#526074] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search books by title, author, or genre..."
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF6EE] dark:bg-[#0E182A] text-xs uppercase text-[#526074] dark:text-[#9FB0C7]">
              <tr>
                <th className="px-4 py-3">Book</th>
                <th className="px-4 py-3">Genre</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Readers / Rating</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7D8] dark:divide-[#243554]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#526074]">
                    Loading catalog...
                  </td>
                </tr>
              ) : (
                books.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FAF6EE]/50 dark:hover:bg-[#192842]/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 aspect-[2/3] rounded overflow-hidden shrink-0">
                          <BookCoverImage src={b.cover_url} title={b.title} className="w-full h-full" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-serif-literary font-bold text-[#142642] dark:text-[#FAF6EE] line-clamp-1">
                            {b.title}
                          </p>
                          <p className="text-xs text-[#526074] dark:text-[#9FB0C7] line-clamp-1">
                            {b.author} • {b.chapter_count} chapters
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">{b.genre_name}</td>
                    <td className="px-4 py-3 text-xs capitalize">{b.reading_type}</td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          quickToggle(b, {
                            publicationStatus:
                              b.publication_status === "published" ? "draft" : "published",
                          })
                        }
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                          b.publication_status === "published"
                            ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {b.publication_status}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="inline-flex items-center gap-1">
                        {b.readers_count} readers • <Star className="w-3 h-3 fill-[#C68B2C] text-[#C68B2C]" />
                        {Number(b.avg_rating || 0).toFixed(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => quickToggle(b, { isFeatured: !b.is_featured })}
                          title="Feature on Student Dashboard"
                          className={`p-1.5 rounded-lg border ${
                            b.is_featured
                              ? "border-[#C68B2C] bg-[#C68B2C]/20 text-[#B4781A]"
                              : "border-[#E5DCCB] dark:border-[#2C4266] text-[#526074]"
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                        </button>
                        <Link
                          href={`/books/${b.id}`}
                          title="View Details"
                          className="p-1.5 rounded-lg border border-[#E5DCCB] dark:border-[#2C4266]"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditModal(b)}
                          title="Edit Book"
                          className="p-1.5 rounded-lg border border-[#E5DCCB] dark:border-[#2C4266]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBook(b)}
                          title="Delete Book"
                          className="p-1.5 rounded-lg border border-red-200 text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="w-full max-w-3xl rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 sm:p-8 shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-serif-literary text-xl font-bold">
                {editingId ? "Edit Book Record" : "Add Book to SALINTALA"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBook} className="space-y-4 text-sm">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase mb-1">Title *</label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase mb-1">Author *</label>
                  <input
                    required
                    value={form.author}
                    onChange={(e) => setForm({ ...form, author: e.target.value })}
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase mb-1">Genre *</label>
                  <select
                    value={form.genreSlug}
                    onChange={(e) => setForm({ ...form, genreSlug: e.target.value })}
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                  >
                    {genres.map((g) => (
                      <option key={g.slug} value={g.slug}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase mb-1">Reading Type</label>
                  <select
                    value={form.readingType}
                    onChange={(e) =>
                      setForm({ ...form, readingType: e.target.value as "hosted" | "external" | "preview" })
                    }
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                  >
                    <option value="hosted">Hosted Content (Full Text)</option>
                    <option value="external">External Link</option>
                    <option value="preview">External Preview</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase mb-1">Publication Status</label>
                  <select
                    value={form.publicationStatus}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        publicationStatus: e.target.value as "published" | "draft" | "archived",
                      })
                    }
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase mb-1">Year</label>
                  <input
                    type="number"
                    value={form.publicationYear}
                    onChange={(e) => setForm({ ...form, publicationYear: e.target.value })}
                    placeholder="e.g., 1909"
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase mb-1">Language</label>
                  <input
                    value={form.language}
                    onChange={(e) => setForm({ ...form, language: e.target.value })}
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase mb-1">Short Description *</label>
                <textarea
                  required
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase mb-1">Full Synopsis</label>
                <textarea
                  rows={2}
                  value={form.synopsis}
                  onChange={(e) => setForm({ ...form, synopsis: e.target.value })}
                  className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                />
              </div>

              {/* Cover URL + Upload */}
              <div className="grid sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-8">
                  <label className="block text-xs font-semibold uppercase mb-1">Verified Cover URL</label>
                  <input
                    value={form.coverUrl}
                    onChange={(e) => setForm({ ...form, coverUrl: e.target.value })}
                    placeholder="https://archive.org/services/img/..."
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                  />
                </div>
                <label className="sm:col-span-4 cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] px-3 py-2 text-xs font-semibold hover:border-[#C68B2C]">
                  <Upload className="w-3.5 h-3.5" /> Upload Cover
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileUpload(f, "cover");
                    }}
                  />
                </label>
              </div>

              {/* Source & License */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase mb-1">Reading / Source URL</label>
                  <input
                    value={form.readingUrl}
                    onChange={(e) => setForm({ ...form, readingUrl: e.target.value, sourceUrl: e.target.value })}
                    placeholder="https://archive.org/details/..."
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase mb-1">Copyright / License</label>
                  <input
                    value={form.copyrightStatus}
                    onChange={(e) => setForm({ ...form, copyrightStatus: e.target.value })}
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2"
                  />
                </div>
              </div>

              {form.readingType === "hosted" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold uppercase">
                      Authorized Full Text {editingId ? "(leave blank to keep existing chapters)" : "*"}
                    </label>
                    <label className="cursor-pointer inline-flex items-center gap-1 text-xs font-semibold text-[#B4781A]">
                      <Upload className="w-3.5 h-3.5" /> Import .txt/.md file
                      <input
                        type="file"
                        accept=".txt,.md"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleFileUpload(f, "text");
                        }}
                      />
                    </label>
                  </div>
                  <textarea
                    rows={5}
                    value={form.rawContent}
                    onChange={(e) => setForm({ ...form, rawContent: e.target.value })}
                    placeholder="Paste authorized public-domain or open-licensed text here. Headings like KABANATA I or CHAPTER 1 automatically split into chapters."
                    className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2 text-xs font-mono"
                  />
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                />
                Feature this book on the Student Dashboard
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EFE7D8] dark:border-[#243554]">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleVerifyUrls}
                    disabled={verifying}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] px-3.5 py-2 text-xs font-semibold"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-[#C68B2C]" />
                    {verifying ? "Checking..." : "Verify URLs"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewOpen((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] px-3.5 py-2 text-xs font-semibold"
                  >
                    <Eye className="w-3.5 h-3.5" /> {previewOpen ? "Hide Preview" : "Preview"}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-5 py-2.5 text-xs font-bold text-white"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {saving ? "Saving..." : editingId ? "Update Book" : "Save Book"}
                </button>
              </div>
            </form>

            {previewOpen && (
              <div className="mt-6 rounded-2xl bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#C68B2C]/50 p-4 flex gap-4">
                <div className="w-20 aspect-[2/3] rounded-lg overflow-hidden shrink-0">
                  <BookCoverImage src={form.coverUrl} title={form.title || "Untitled"} className="w-full h-full" />
                </div>
                <div className="space-y-1 text-xs">
                  <p className="font-bold text-[#B4781A]">Student Card Preview ({form.publicationStatus})</p>
                  <h3 className="font-serif-literary text-base font-bold">{form.title || "Book Title"}</h3>
                  <p>{form.author || "Author Name"}</p>
                  <p className="opacity-80">{form.description || "Description preview..."}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
