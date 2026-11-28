"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  Sparkles,
  ArrowRight,
  Compass,
  TrendingUp,
} from "lucide-react";
import { BookCard, type BookCardData } from "@/components/BookCard";
import { BookCoverImage } from "@/components/BookCoverImage";
import { formatReadingDuration } from "@/lib/sanitize";

interface ContinueReadingItem {
  id: number;
  title: string;
  author: string;
  cover_url: string;
  reading_type: "hosted" | "external" | "preview";
  genre_name: string;
  progress_percent: number;
  current_chapter_number: number;
  last_position_label: string;
  last_read_at: string | null;
}

interface DashboardData {
  stats: {
    totalStarted: number;
    booksCompleted: number;
    currentlyReading: number;
    totalReadingSeconds: number;
    avgProgress: number;
    sessionsCount: number;
  };
  featuredBook: (BookCardData & { synopsis?: string; publication_year?: number | null }) | null;
  continueReading: ContinueReadingItem[];
  recommendedBooks: BookCardData[];
  popularBooks: BookCardData[];
  recentlyAddedBooks: BookCardData[];
}

export default function StudentDashboardPage() {
  const [user, setUser] = useState<{ full_name: string; username: string } | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetch("/api/auth/me"), fetch("/api/student/dashboard")])
      .then(async ([meRes, dashRes]) => {
        if (meRes.status === 401 || dashRes.status === 401) {
          window.location.assign("/login");
          return;
        }
        const [meData, dashData] = await Promise.all([meRes.json(), dashRes.json()]);
        if (meData.user) setUser(meData.user);
        if (dashData.error) {
          setError(dashData.error);
        } else {
          setData(dashData);
        }
      })
      .catch(() => setError("Hindi maikarga ang datos ng iyong talaan."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-3xl bg-[#EFE7D8] dark:bg-[#192842]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842]" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 p-6 text-sm text-red-800 dark:text-red-200">
        {error || "Hindi maikarga ang talaan ng mag-aaral."}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Maligayang Pagbati at Tampok na Aklat */}
      <section className="rounded-3xl bg-gradient-to-br from-[#142642] via-[#1B3358] to-[#0F1D33] text-[#FAF6EE] p-6 sm:p-8 shadow-lg border border-[#C68B2C]/25">
        <div className="grid lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C68B2C]/20 border border-[#C68B2C]/40 px-3 py-1 text-xs font-semibold text-[#E5A93C]">
              <Sparkles className="w-3.5 h-3.5" />
              Maligayang Pagbabalik
            </span>
            <h1 className="font-serif-literary text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight">
              Kumusta, {user?.full_name || "Mambabasa"}!
            </h1>
            <p className="text-sm sm:text-base text-[#D3DFEE] max-w-2xl leading-relaxed">
              Tuklasin ang mga kuwento, tula, at nobelang pamana ng ating lahi. Bawat pahina ay
              naghahatid ng bagong pag-unawa at inspirasyon.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/student/explore"
                className="inline-flex items-center gap-2 rounded-xl bg-[#C68B2C] hover:bg-[#B4781A] px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0B1322] transition-colors"
              >
                <Compass className="w-4 h-4" />
                Galugarin ang Aklatan
              </Link>
              <Link
                href="/student/requests"
                className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors"
              >
                Humiling ng Aklat
              </Link>
            </div>
          </div>

          {data.featuredBook && (
            <div className="lg:col-span-5 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15 p-4 flex gap-4 items-center">
              <div className="w-24 sm:w-28 aspect-[2/3] rounded-xl overflow-hidden shrink-0 shadow-md">
                <BookCoverImage
                  src={data.featuredBook.cover_url}
                  title={data.featuredBook.title}
                  author={data.featuredBook.author}
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#E5A93C]">
                  Tampok na Rekomendasyon
                </p>
                <h2 className="font-serif-literary text-base font-bold leading-snug line-clamp-2">
                  {data.featuredBook.title}
                </h2>
                <p className="text-xs text-[#D3DFEE] truncate">{data.featuredBook.author}</p>
                <p className="text-xs text-[#C5D3E6] line-clamp-2">{data.featuredBook.description}</p>
                <Link
                  href={`/books/${data.featuredBook.id}`}
                  className="inline-flex items-center gap-1 pt-1 text-xs font-bold text-[#E5A93C] hover:underline"
                >
                  Buksan ang Aklat <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Estadistika sa Pagbabasa */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7]">
              Nasimulang Aklat
            </span>
            <BookOpen className="w-4 h-4 text-[#142642] dark:text-[#E5A93C]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            {data.stats.totalStarted}
          </p>
          <p className="text-xs text-[#526074] dark:text-[#9FB0C7] mt-1">
            Karaniwang {data.stats.avgProgress}% ang natapos
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7]">
              Natapos na Aklat
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            {data.stats.booksCompleted}
          </p>
          <p className="text-xs text-[#526074] dark:text-[#9FB0C7] mt-1">Mga natapos na akda</p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7]">
              Kasalukuyang Binabasa
            </span>
            <Flame className="w-4 h-4 text-[#C68B2C]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            {data.stats.currentlyReading}
          </p>
          <p className="text-xs text-[#526074] dark:text-[#9FB0C7] mt-1">
            Kasalukuyang ipinagpapatuloy
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7]">
              Oras ng Pagbabasa
            </span>
            <Clock className="w-4 h-4 text-[#1E3A5F] dark:text-[#E5A93C]" />
          </div>
          <p className="mt-2 text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            {formatReadingDuration(data.stats.totalReadingSeconds)}
          </p>
          <p className="text-xs text-[#526074] dark:text-[#9FB0C7] mt-1">
            {data.stats.sessionsCount} naitalang sesyon
          </p>
        </div>
      </section>

      {/* Magpatuloy sa Pagbabasa */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif-literary text-xl sm:text-2xl font-bold text-[#142642] dark:text-[#FAF6EE]">
              Magpatuloy sa Pagbabasa
            </h2>
            <p className="text-xs sm:text-sm text-[#526074] dark:text-[#9FB0C7]">
              Bumalik nang direkta sa iyong huling kabanata at posisyon ng pagbabasa.
            </p>
          </div>
          {data.continueReading.length > 0 && (
            <Link
              href="/student/continue-reading"
              className="text-xs sm:text-sm font-semibold text-[#B4781A] dark:text-[#E5A93C] hover:underline"
            >
              Tingnan Lahat
            </Link>
          )}
        </div>

        {data.continueReading.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-dashed border-[#D7CBB8] dark:border-[#2C4266] p-8 text-center">
            <p className="font-serif-literary text-base font-semibold text-[#142642] dark:text-[#FAF6EE]">
              Wala pang kasalukuyang binabasang aklat
            </p>
            <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
              Magbukas ng anumang nobela, tula, o kuwento mula sa Galugarin ang mga Aklat at
              awtomatikong mai-save ang iyong posisyon dito.
            </p>
            <Link
              href="/student/explore"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2 text-xs font-semibold text-white"
            >
              Maghanap ng Aklat <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.continueReading.map((item) => {
              const pct = Math.round(Number(item.progress_percent || 0));
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 flex gap-4 shadow-xs hover:shadow-md transition-shadow"
                >
                  <div className="w-20 aspect-[2/3] rounded-xl overflow-hidden shrink-0">
                    <BookCoverImage
                      src={item.cover_url}
                      title={item.title}
                      author={item.author}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#B4781A] dark:text-[#E5A93C]">
                        {item.genre_name}
                      </span>
                      <h3 className="font-serif-literary text-sm font-bold text-[#172030] dark:text-[#F4EFE6] line-clamp-2 mt-0.5">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#526074] dark:text-[#9FB0C7] truncate">
                        {item.author}
                      </p>
                      <p className="text-[11px] text-[#526074] dark:text-[#9FB0C7] mt-1.5 line-clamp-1">
                        Posisyon: {item.last_position_label || `Kabanata ${item.current_chapter_number}`}
                      </p>
                    </div>

                    <div className="mt-3 space-y-2">
                      {item.reading_type === "hosted" ? (
                        <div>
                          <div className="flex justify-between text-[11px] font-semibold mb-1">
                            <span>Progreso</span>
                            <span className="text-[#142642] dark:text-[#E5A93C]">{pct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-[#EFE7D8] dark:bg-[#1E2E4A] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#C68B2C]"
                              style={{ width: `${Math.max(3, pct)}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                          Panlabas na Sanggunian
                        </p>
                      )}

                      <Link
                        href={`/read/${item.id}`}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] py-2 text-xs font-bold text-white transition-colors"
                      >
                        Magpatuloy sa Pagbabasa <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Inirerekomendang Aklat */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif-literary text-xl sm:text-2xl font-bold text-[#142642] dark:text-[#FAF6EE]">
              Inirerekomenda Para sa Iyo
            </h2>
            <p className="text-xs sm:text-sm text-[#526074] dark:text-[#9FB0C7]">
              Pinili batay sa iyong kasaysayan ng pagbabasa, paboritong kategorya, at mga kamakailang
              tiningnan na akda.
            </p>
          </div>
          <Link
            href="/student/explore"
            className="text-xs sm:text-sm font-semibold text-[#B4781A] dark:text-[#E5A93C] hover:underline"
          >
            Tingnan Lahat
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
          {data.recommendedBooks.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      </section>

      {/* Sikat at Bagong Dagdag */}
      <section className="grid lg:grid-cols-2 gap-8">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#C68B2C]" />
            <h2 className="font-serif-literary text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
              Sikat sa mga Mag-aaral
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {data.popularBooks.slice(0, 3).map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#C68B2C]" />
            <h2 className="font-serif-literary text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
              Mga Bagong Dagdag
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {data.recentlyAddedBooks.slice(0, 3).map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
