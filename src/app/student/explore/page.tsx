"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal, BookX, BookPlus } from "lucide-react";
import { BookCard, type BookCardData } from "@/components/BookCard";

interface Genre {
  id: number;
  slug: string;
  name: string;
  book_count: number;
}

function ExploreContent() {
  const searchParams = useSearchParams();
  const initialGenre = searchParams.get("genre") || "all";

  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState(initialGenre);
  const [sort, setSort] = useState("popular");
  const [readingType, setReadingType] = useState("all");
  const [genres, setGenres] = useState<Genre[]>([]);
  const [books, setBooks] = useState<BookCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/genres")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.genres)) setGenres(d.genres);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (genre !== "all") params.set("genre", genre);
      if (sort) params.set("sort", sort);
      if (readingType !== "all") params.set("readingType", readingType);

      fetch(`/api/books?${params.toString()}`, { signal: controller.signal })
        .then((r) => r.json())
        .then((d) => {
          if (d.error) setError(d.error);
          else setBooks(d.books || []);
        })
        .catch((err) => {
          if (err.name !== "AbortError") setError("Failed to search library.");
        })
        .finally(() => setLoading(false));
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, genre, sort, readingType]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            Explore Digital Book Library
          </h1>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
            Search Filipino novels, epics, poetry, short stories, essays, and educational archives.
          </p>
        </div>
        <span className="text-xs font-semibold text-[#526074] dark:text-[#9FB0C7]">
          {loading ? "Searching..." : `${books.length} book${books.length === 1 ? "" : "s"} found`}
        </span>
      </div>

      {/* Search & Filter Controls */}
      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 sm:p-5 shadow-xs space-y-4">
        <div className="grid md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-[#526074] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, author, genre, keywords, or description..."
              aria-label="Search books"
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] pl-10 pr-4 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Sort books"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
            >
              <option value="popular">Sort: Most Popular</option>
              <option value="recent">Sort: Recently Added</option>
              <option value="highest_rated">Sort: Highest Rated</option>
              <option value="alphabetical">Sort: Alphabetical (A–Z)</option>
              <option value="most_read">Sort: Most Read</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by reading format"
              value={readingType}
              onChange={(e) => setReadingType(e.target.value)}
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm focus:border-[#C68B2C] focus:outline-none"
            >
              <option value="all">All Formats</option>
              <option value="hosted">Hosted Full Text (Read Here)</option>
              <option value="preview">Archival Preview</option>
              <option value="external">External Link</option>
            </select>
          </div>
        </div>

        {/* Genre Chips */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <SlidersHorizontal className="w-4 h-4 text-[#C68B2C] shrink-0" />
          <button
            type="button"
            onClick={() => setGenre("all")}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              genre === "all"
                ? "bg-[#142642] text-white dark:bg-[#C68B2C] dark:text-[#0B1322]"
                : "bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#263858] text-[#526074] dark:text-[#C5D1E2] hover:border-[#C68B2C]"
            }`}
          >
            All Categories
          </button>
          {genres.map((g) => (
            <button
              key={g.slug}
              type="button"
              onClick={() => setGenre(g.slug)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                genre === g.slug
                  ? "bg-[#142642] text-white dark:bg-[#C68B2C] dark:text-[#0B1322]"
                  : "bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#263858] text-[#526074] dark:text-[#C5D1E2] hover:border-[#C68B2C]"
              }`}
            >
              {g.name} ({g.book_count})
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-800">{error}</div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-80 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842] animate-pulse" />
          ))}
        </div>
      ) : books.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-10 text-center space-y-3">
          <BookX className="w-10 h-10 text-[#C68B2C] mx-auto" />
          <h2 className="font-serif-literary text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            No matching books available
          </h2>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] max-w-md mx-auto">
            We couldn&apos;t find any books matching your current search or genre filter. Try clearing
            filters or request a new Filipino book for our library!
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setGenre("all");
                setReadingType("all");
              }}
              className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] px-4 py-2 text-xs font-semibold"
            >
              Clear Filters
            </button>
            <Link
              href="/student/requests"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2 text-xs font-semibold text-white"
            >
              <BookPlus className="w-3.5 h-3.5" /> Request This Book
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {books.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function ExploreBooksPage() {
  return (
    <Suspense fallback={<div className="text-sm">Loading library catalog...</div>}>
      <ExploreContent />
    </Suspense>
  );
}
