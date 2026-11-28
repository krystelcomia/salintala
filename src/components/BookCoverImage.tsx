"use client";

import React, { useState } from "react";
import { BookOpen } from "lucide-react";

export function BookCoverImage({
  src,
  title,
  author,
  className = "",
}: {
  src?: string | null;
  title: string;
  author?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-between p-4 text-center bg-gradient-to-br from-[#142642] via-[#1E3A5F] to-[#0F1D33] text-[#FAF6EE] border border-[#C68B2C]/30 select-none ${className}`}
      >
        <div className="w-full flex justify-between items-center opacity-70 text-[10px] uppercase tracking-widest text-[#E5A93C]">
          <span>SalinTala</span>
          <BookOpen className="w-3.5 h-3.5" />
        </div>
        <div className="my-auto px-1">
          <p className="font-serif-literary font-semibold text-sm leading-snug line-clamp-4">
            {title}
          </p>
          {author && (
            <p className="text-[11px] text-[#E5A93C]/90 mt-2 line-clamp-2">{author}</p>
          )}
        </div>
        <div className="w-10 h-0.5 bg-[#C68B2C]/60 rounded-full" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`Pabalat ng ${title}`}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover bg-[#EFE7D8] dark:bg-[#192842] ${className}`}
    />
  );
}
