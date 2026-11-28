"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, ArrowRight } from "lucide-react";
import { BookCoverImage } from "@/components/BookCoverImage";
import { useToast } from "@/components/ToastProvider";

interface FavoriteItem {
  book_id: number;
  title: string;
  author: string;
  description: string;
  cover_url: string;
  genre_name: string;
  progress_percent: number;
  reading_type: string;
}

export default function FavoritesPage() {
  const { toast } = useToast();
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    fetch("/api/student/library")
      .then((r) => r.json())
      .then((d) => setFavorites(d.favorites || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch("/api/student/library")
      .then((r) => r.json())
      .then((d) => setFavorites(d.favorites || []))
      .finally(() => setLoading(false));
  }, []);

  const removeFavorite = async (bookId: number) => {
    const res = await fetch(`/api/books/${bookId}/library`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavorite: false }),
    });
    if (res.ok) {
      toast("Inalis sa Mga Paborito.", "info");
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
          Mga Paboritong Aklat
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
          Mga paborito mong babasahin at akdang pampanitikan sa SalinTala.
        </p>
      </div>

      {loading ? (
        <div className="h-44 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842] animate-pulse" />
      ) : favorites.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-10 text-center space-y-3">
          <Heart className="w-10 h-10 text-[#C68B2C] mx-auto" />
          <h2 className="font-serif-literary text-lg font-bold">Wala pang naka-save na paboritong aklat</h2>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7]">
            I-click ang &ldquo;Idagdag sa Paborito&rdquo; sa alinmang pahina ng Detalye ng Aklat
            upang maitabi rito ang iyong mga paboritong babasahin.
          </p>
          <Link
            href="/student/explore"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2 text-xs font-semibold text-white"
          >
            Galugarin ang mga Aklat <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {favorites.map((item) => (
            <div
              key={item.book_id}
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
                    <h3 className="font-serif-literary text-base font-bold line-clamp-2 hover:underline">
                      {item.title}
                    </h3>
                  </Link>
                  <p className="text-xs text-[#526074] dark:text-[#9FB0C7] mt-0.5">{item.author}</p>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <Link
                    href={`/read/${item.book_id}`}
                    className="flex-1 text-center rounded-lg bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] py-2 text-xs font-semibold text-white"
                  >
                    Basahin
                  </Link>
                  <button
                    type="button"
                    onClick={() => removeFavorite(item.book_id)}
                    className="rounded-lg border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
                  >
                    Alisin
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
