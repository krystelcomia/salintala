"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, CheckCircle2, Heart, Bookmark, Trash2, ArrowRight } from "lucide-react";
import { BookCoverImage } from "@/components/BookCoverImage";
import { useToast } from "@/components/ToastProvider";

interface LibraryBookItem {
  id: number;
  book_id: number;
  title: string;
  author: string;
  cover_url: string;
  genre_name: string;
  reading_type: "hosted" | "external" | "preview";
  status: "want_to_read" | "reading" | "completed";
  is_favorite: number;
  progress_percent: number;
  last_position_label: string;
}

type ShelfTab = "reading" | "want_to_read" | "completed" | "favorites";

export default function MyLibraryPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState<ShelfTab>("reading");
  const [data, setData] = useState<{
    currentlyReading: LibraryBookItem[];
    wantToRead: LibraryBookItem[];
    completed: LibraryBookItem[];
    favorites: LibraryBookItem[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetch("/api/student/library")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => toast("Hindi maikarga ang aklatan.", "error"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch("/api/student/library")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(() => toast("Hindi maikarga ang aklatan.", "error"))
      .finally(() => setLoading(false));
  }, [toast]);

  const updateShelf = async (bookId: number, payload: { status?: string; isFavorite?: boolean }) => {
    const res = await fetch(`/api/books/${bookId}/library`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      toast("Na-update ang iyong aklatan.", "success");
      load();
    } else {
      toast("Hindi ma-update ang istante.", "error");
    }
  };

  const removeEntry = async (bookId: number) => {
    const res = await fetch(`/api/books/${bookId}/library`, { method: "DELETE" });
    if (res.ok) {
      toast("Inalis mula sa sariling aklatan.", "info");
      load();
    }
  };

  const activeList =
    tab === "reading"
      ? data?.currentlyReading || []
      : tab === "want_to_read"
        ? data?.wantToRead || []
        : tab === "completed"
          ? data?.completed || []
          : data?.favorites || [];

  const tabs: Array<{
    key: ShelfTab;
    label: string;
    count: number;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: "reading", label: "Kasalukuyang Binabasa", count: data?.currentlyReading.length || 0, icon: BookOpen },
    { key: "want_to_read", label: "Nais Basahin", count: data?.wantToRead.length || 0, icon: Bookmark },
    { key: "completed", label: "Tapos Na", count: data?.completed.length || 0, icon: CheckCircle2 },
    { key: "favorites", label: "Mga Paborito", count: data?.favorites.length || 0, icon: Heart },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            Aking Sariling Aklatan
          </h1>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7]">
            Ang iyong pribadong istante, mga naka-save na paborito, at kasalukuyang progreso.
          </p>
        </div>
        <Link
          href="/student/explore"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2.5 text-xs font-semibold text-white"
        >
          Tumuklas ng Higit Pang Aklat <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Mga Tab */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const isActive = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors ${
                isActive
                  ? "bg-[#142642] text-white dark:bg-[#C68B2C] dark:text-[#0B1322]"
                  : "bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] text-[#526074] dark:text-[#C5D1E2] hover:border-[#C68B2C]"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
              <span className="rounded-full bg-black/10 dark:bg-white/15 px-2 py-0.5 text-[11px]">
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842] animate-pulse" />
          ))}
        </div>
      ) : activeList.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-dashed border-[#D7CBB8] dark:border-[#2C4266] p-10 text-center">
          <p className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
            Walang laman ang istanteng ito
          </p>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
            Magdagdag ng mga aklat mula sa Galugarin ang mga Aklat upang maisaayos ang iyong pagbabasa.
          </p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {activeList.map((item) => (
            <div
              key={`${tab}-${item.book_id}`}
              className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 flex gap-4 shadow-xs"
            >
              <Link href={`/books/${item.book_id}`} className="w-24 aspect-[2/3] rounded-xl overflow-hidden shrink-0">
                <BookCoverImage
                  src={item.cover_url}
                  title={item.title}
                  author={item.author}
                  className="w-full h-full"
                />
              </Link>
              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-bold text-[#B4781A] dark:text-[#E5A93C]">
                    {item.genre_name}
                  </span>
                  <Link href={`/books/${item.book_id}`}>
                    <h3 className="font-serif-literary text-base font-bold text-[#172030] dark:text-[#F4EFE6] line-clamp-1 hover:underline">
                      {item.title}
                    </h3>
                  </Link>
                  <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">{item.author}</p>
                  {item.reading_type === "hosted" && (
                    <div className="mt-2">
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="truncate text-[#526074] dark:text-[#9FB0C7]">
                          {item.last_position_label || "Handa nang basahin"}
                        </span>
                        <span className="font-bold">{Math.round(item.progress_percent)}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#EFE7D8] dark:bg-[#1E2E4A] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#C68B2C]"
                          style={{ width: `${Math.round(item.progress_percent)}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-3 pt-2 border-t border-[#EFE7D8] dark:border-[#243554]">
                  <Link
                    href={`/read/${item.book_id}`}
                    className="rounded-lg bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {item.status === "reading" ? "Magpatuloy" : "Basahin"}
                  </Link>
                  {item.status !== "completed" && (
                    <button
                      type="button"
                      onClick={() => updateShelf(item.book_id, { status: "completed" })}
                      className="rounded-lg border border-[#E5DCCB] dark:border-[#2C4266] px-2.5 py-1.5 text-xs font-medium hover:border-emerald-500"
                    >
                      Markahang Tapos Na
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => updateShelf(item.book_id, { isFavorite: !item.is_favorite })}
                    aria-label="Idagdag o alisin sa paborito"
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1 ${
                      item.is_favorite
                        ? "border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                        : "border-[#E5DCCB] dark:border-[#2C4266]"
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${item.is_favorite ? "fill-current" : ""}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeEntry(item.book_id)}
                    aria-label="Alisin mula sa aklatan"
                    className="ml-auto p-1.5 text-[#526074] hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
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
