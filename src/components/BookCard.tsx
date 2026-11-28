"use client";

import Link from "next/link";
import { Star, BookOpen, ExternalLink, Users, Sparkles } from "lucide-react";
import { BookCoverImage } from "./BookCoverImage";

export interface BookCardData {
  id: number;
  title: string;
  author: string;
  description: string;
  cover_url: string;
  genre_name: string;
  genre_slug: string;
  reading_type: "hosted" | "external" | "preview";
  avg_rating?: number;
  review_count?: number;
  readers_count?: number;
  estimated_reading_minutes?: number;
  user_reading_status?: "want_to_read" | "reading" | "completed" | null;
  user_progress_percent?: number;
  is_featured?: number | boolean;
}

export function BookCard({ book }: { book: BookCardData }) {
  const isReading = book.user_reading_status === "reading";
  const isCompleted = book.user_reading_status === "completed";
  const isWant = book.user_reading_status === "want_to_read";
  const progress = Math.round(Number(book.user_progress_percent || 0));

  const ctaHref = isReading ? `/read/${book.id}` : `/books/${book.id}`;
  const ctaLabel = isReading
    ? "Magpatuloy sa Pagbabasa"
    : book.reading_type === "hosted"
      ? "Tingnan at Basahin"
      : "Tingnan ang Detalye";

  return (
    <article className="group flex flex-col rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#263858] shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-200 overflow-hidden">
      <Link href={`/books/${book.id}`} className="relative block aspect-[2/3] w-full overflow-hidden bg-[#EFE7D8] dark:bg-[#1A2842]">
        <BookCoverImage
          src={book.cover_url}
          title={book.title}
          author={book.author}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-x-0 top-0 p-2 flex items-start justify-between gap-1 bg-gradient-to-b from-black/55 via-black/20 to-transparent">
          <span
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold backdrop-blur-sm ${
              book.reading_type === "hosted"
                ? "bg-[#142642]/90 text-[#FAF6EE]"
                : "bg-amber-600/90 text-white"
            }`}
          >
            {book.reading_type === "hosted" ? (
              <>
                <BookOpen className="w-3 h-3 shrink-0" /> Basahin Online
              </>
            ) : book.reading_type === "preview" ? (
              <>
                <ExternalLink className="w-3 h-3 shrink-0" /> Pagsulyap
              </>
            ) : (
              <>
                <ExternalLink className="w-3 h-3 shrink-0" /> Panlabas
              </>
            )}
          </span>
          {Boolean(book.is_featured) && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#C68B2C] px-2 py-0.5 text-[10px] font-bold text-white shadow">
              <Sparkles className="w-2.5 h-2.5 shrink-0" /> Tampok
            </span>
          )}
        </div>

        {(isReading || isCompleted || isWant) && (
          <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/80 via-black/45 to-transparent text-white">
            <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
              <span>
                {isCompleted
                  ? "Tapos Na"
                  : isReading
                    ? "Kasalukuyang Binabasa"
                    : "Nais Basahin"}
              </span>
              {isReading && book.reading_type === "hosted" && <span>{progress}%</span>}
            </div>
            {isReading && book.reading_type === "hosted" && (
              <div className="h-1.5 w-full rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#E5A93C]"
                  style={{ width: `${Math.max(4, progress)}%` }}
                />
              </div>
            )}
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <span className="inline-block w-fit rounded-md bg-[#F3ECE0] dark:bg-[#1E2E4A] px-2 py-0.5 text-[11px] font-semibold text-[#142642] dark:text-[#E5A93C] mb-2">
          {book.genre_name}
        </span>

        <Link href={`/books/${book.id}`} className="group-hover:text-[#B4781A] dark:group-hover:text-[#E5A93C] transition-colors">
          <h3 className="font-serif-literary text-base font-bold leading-snug text-[#172030] dark:text-[#F4EFE6] line-clamp-2">
            {book.title}
          </h3>
        </Link>

        <p className="text-xs font-medium text-[#526074] dark:text-[#9FB0C7] mt-1 line-clamp-1">
          {book.author}
        </p>

        <p className="text-xs text-[#526074] dark:text-[#9FB0C7] mt-2 line-clamp-2 leading-relaxed flex-1">
          {book.description}
        </p>

        <div className="mt-3 pt-3 border-t border-[#EFE7D8] dark:border-[#243554] flex items-center justify-between text-xs text-[#526074] dark:text-[#9FB0C7]">
          <span className="inline-flex items-center gap-1 font-semibold">
            <Star className="w-3.5 h-3.5 fill-[#C68B2C] text-[#C68B2C]" />
            {Number(book.avg_rating || 0) > 0 ? Number(book.avg_rating).toFixed(1) : "Bago"}
            {Number(book.review_count || 0) > 0 && (
              <span className="font-normal opacity-80">({book.review_count})</span>
            )}
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5" />
            {book.readers_count || 0}
          </span>
        </div>

        <Link
          href={ctaHref}
          className="mt-3 inline-flex items-center justify-center rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:hover:bg-[#B4781A] px-3.5 py-2 text-xs font-semibold text-white transition-colors"
        >
          {ctaLabel}
        </Link>
      </div>
    </article>
  );
}
