"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpenCheck } from "lucide-react";
import { BookCoverImage } from "@/components/BookCoverImage";

interface ReadingRow {
  book_id: number;
  title: string;
  author: string;
  cover_url: string;
  genre_name: string;
  reading_type: "hosted" | "external" | "preview";
  progress_percent: number;
  current_chapter_number: number;
  last_position_label: string;
  last_read_at: string | null;
}

export default function ContinueReadingPage() {
  const [items, setItems] = useState<ReadingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/student/library")
      .then((r) => r.json())
      .then((d) => setItems(d.currentlyReading || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
          Magpatuloy sa Pagbabasa
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
          Ipagpatuloy ang pagbabasa eksakto kung saan ka tumigil gamit ang awtomatikong pagbalik ng
          kabanata at posisyon.
        </p>
      </div>

      {loading ? (
        <div className="h-40 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842] animate-pulse" />
      ) : items.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-10 text-center space-y-3">
          <BookOpenCheck className="w-10 h-10 text-[#C68B2C] mx-auto" />
          <h2 className="font-serif-literary text-lg font-bold">
            Wala pang aktibong aklat na binabasa
          </h2>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7]">
            Magsimula ng anumang aklat mula sa aming aklatan upang makita rito ang iyong naka-save
            na progreso.
          </p>
          <Link
            href="/student/explore"
            className="inline-flex items-center gap-2 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2 text-xs font-semibold text-white"
          >
            Galugarin ang mga Aklat <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <div
              key={item.book_id}
              className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-5 flex gap-4 shadow-xs"
            >
              <div className="w-24 aspect-[2/3] rounded-xl overflow-hidden shrink-0">
                <BookCoverImage
                  src={item.cover_url}
                  title={item.title}
                  author={item.author}
                  className="w-full h-full"
                />
              </div>
              <div className="flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <span className="text-[11px] font-bold text-[#B4781A] dark:text-[#E5A93C]">
                    {item.genre_name}
                  </span>
                  <h3 className="font-serif-literary text-base font-bold line-clamp-2 mt-0.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#526074] dark:text-[#9FB0C7] mt-0.5">{item.author}</p>
                  <p className="text-xs text-[#526074] dark:text-[#9FB0C7] mt-2 line-clamp-2">
                    Naka-save na posisyon:{" "}
                    {item.last_position_label || `Kabanata ${item.current_chapter_number}`}
                  </p>
                </div>

                <div className="mt-4 space-y-2">
                  {item.reading_type === "hosted" && (
                    <div>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span>Progreso</span>
                        <span>{Math.round(item.progress_percent)}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-[#EFE7D8] dark:bg-[#1E2E4A] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#C68B2C]"
                          style={{ width: `${Math.max(4, Math.round(item.progress_percent))}%` }}
                        />
                      </div>
                    </div>
                  )}
                  <Link
                    href={`/read/${item.book_id}`}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] py-2.5 text-xs font-bold text-white"
                  >
                    Magpatuloy sa Pagbabasa <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
