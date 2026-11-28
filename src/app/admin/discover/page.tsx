"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Globe2, ExternalLink, PlusCircle, ShieldCheck, AlertTriangle } from "lucide-react";
import { BookCoverImage } from "@/components/BookCoverImage";
import { useToast } from "@/components/ToastProvider";

interface DiscoveredBook {
  externalId: string;
  sourceName: string;
  title: string;
  author: string;
  publicationYear: number | null;
  publicationInfo: string;
  genreSuggestion: string;
  description: string;
  coverUrl: string;
  sourceUrl: string;
  readingUrl: string;
  availabilityType: "full-text" | "preview" | "external-link";
  canHostFullText: boolean;
  copyrightStatus: string;
  licenseInfo: string;
  language: string;
}

const PRESET_QUERIES = [
  { label: "Mga Nobelang Pilipino", q: "Tagalog nobela Rizal" },
  { label: "Mga Tulang Tagalog", q: "Florante Balagtas tula" },
  { label: "Kuwentong-Bayan at Alamat", q: "Philippine folk tales alamat" },
  { label: "Maikling Kuwentong Tagalog", q: "Tagalog kuwento" },
  { label: "Klasikong Panitikan", q: "El Filibusterismo Urbana" },
  { label: "Mga Materyales sa Pag-aaral", q: "Tagalog grammar language" },
];

const AVAILABILITY_LABEL: Record<string, string> = {
  "full-text": "Buong Teksto",
  preview: "Pagsulyap",
  "external-link": "Panlabas na Link",
};

function DiscoverContent() {
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "Tagalog Philippine literature";
  const linkedRequestId = searchParams.get("requestId") || "";

  const [query, setQuery] = useState(initialQuery);
  const [sourceFilter, setSourceFilter] = useState("all");
  const [results, setResults] = useState<DiscoveredBook[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [genres, setGenres] = useState<Array<{ slug: string; name: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [selectedGenres, setSelectedGenres] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/genres")
      .then((r) => r.json())
      .then((d) => setGenres(d.genres || []));
  }, []);

  const runSearch = async (searchQuery = query, src = sourceFilter) => {
    setLoading(true);
    setWarnings([]);
    try {
      const params = new URLSearchParams({ q: searchQuery, source: src });
      const res = await fetch(`/api/admin/discover?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Hindi nagtagumpay ang paghahanap online.", "error");
        return;
      }
      setResults(data.results || []);
      setWarnings(data.warnings || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ q: initialQuery, source: "all" });
    fetch(`/api/admin/discover?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setResults(data.results || []);
        setWarnings(data.warnings || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialQuery]);

  const handleVerifyAndImport = async (book: DiscoveredBook, mode: "hosted" | "external") => {
    setAddingId(book.externalId);
    try {
      const verifyRes = await fetch("/api/admin/books/verify-source", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceUrl: book.sourceUrl,
          readingUrl: book.readingUrl,
          coverUrl: book.coverUrl,
        }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyData.valid) {
        toast("Nabigo ang beripikasyon ng URL ng pinagmulan. Hindi maaaring ilathala.", "error");
        return;
      }

      const chosenMode =
        mode === "hosted" && book.canHostFullText
          ? "hosted"
          : book.availabilityType === "preview"
            ? "preview"
            : "external";

      const createRes = await fetch("/api/admin/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: book.title,
          author: book.author,
          description: book.description,
          synopsis: `${book.description} (${book.publicationInfo})`,
          genreSlug: selectedGenres[book.externalId] || book.genreSuggestion || "klasikong-panitikan",
          coverUrl: book.coverUrl,
          publicationYear: book.publicationYear,
          language: book.language,
          readingType: chosenMode,
          publicationStatus: "published",
          sourceName: book.sourceName,
          sourceUrl: book.sourceUrl,
          readingUrl: book.readingUrl,
          copyrightStatus: book.copyrightStatus,
          licenseInfo: book.licenseInfo,
          availabilityType: chosenMode === "hosted" ? "full-text" : book.availabilityType,
          externalIdentifier: book.externalId,
          isVerified: true,
          autoFetchPublicDomain: chosenMode === "hosted",
          linkedRequestId: linkedRequestId || undefined,
        }),
      });

      const created = await createRes.json();
      if (!createRes.ok) {
        toast(created.error || "Hindi maidagdag ang aklat.", "error");
        return;
      }

      toast(
        `Naberipika at naidagdag ang "${book.title}" (${chosenMode === "hosted" ? `${created.chaptersCount} nakahost na kabanata` : "awtorisadong panlabas na link"}).`,
        "success"
      );
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
          Maghanap ng mga Aklat Pilipino Online
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
          Maghanap sa mga lehitimong pampublikong arkibo (Project Gutenberg, Internet Archive,
          Tagalog Wikisource, Open Library, Google Books). Bineberipika ang karapatan at URL bago
          ilathala.
        </p>
        {linkedRequestId && (
          <p className="mt-2 inline-block rounded-lg bg-amber-100 text-amber-900 px-3 py-1 text-xs font-bold">
            Tinutugunan ang Hiling ng Mag-aaral #{linkedRequestId} — Ang pagdaragdag ng aklat sa
            ibaba ay awtomatikong mag-uugnay at magmamarka rito bilang &ldquo;Idinagdag sa
            Aklatan&rdquo;.
          </p>
        )}
      </div>

      {/* Pormularyo sa Paghahanap */}
      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-5 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="flex flex-wrap gap-3"
        >
          <div className="flex-1 min-w-[240px] relative">
            <Search className="w-4 h-4 text-[#526074] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Maghanap ng nobelang Pilipino, tula, Rizal, Balagtas, kuwentong-bayan..."
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          >
            <option value="all">Lahat ng Beripikadong Arkibo</option>
            <option value="gutenberg">Project Gutenberg</option>
            <option value="archive">Internet Archive</option>
            <option value="wikisource">Tagalog Wikisource</option>
            <option value="openlibrary">Open Library</option>
            <option value="google">Google Books</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-5 py-2.5 text-sm font-bold text-white"
          >
            <Globe2 className="w-4 h-4" />
            {loading ? "Naghahanap..." : "Maghanap Online"}
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {PRESET_QUERIES.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => {
                setQuery(p.q);
                runSearch(p.q, sourceFilter);
              }}
              className="rounded-full bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#263858] hover:border-[#C68B2C] px-3 py-1 text-xs font-semibold"
            >
              {p.label}
            </button>
          ))}
        </div>

        {warnings.length > 0 && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-1">
            {warnings.map((w, i) => (
              <p key={i} className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {w}
              </p>
            ))}
          </div>
        )}
      </div>

      {/* Mga Resulta */}
      {loading ? (
        <div className="grid md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842] animate-pulse" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-10 text-center text-sm text-[#526074]">
          Walang aklat na nakuha para sa paghahanap na ito. Subukan ang ibang salita o pinagmulang
          arkibo.
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {results.map((item) => (
            <div
              key={`${item.sourceName}-${item.externalId}`}
              className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-5 flex gap-4 shadow-xs"
            >
              <div className="w-24 aspect-[2/3] rounded-xl overflow-hidden shrink-0">
                <BookCoverImage
                  src={item.coverUrl}
                  title={item.title}
                  author={item.author}
                  className="w-full h-full"
                />
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between space-y-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#142642] text-white dark:bg-[#C68B2C] dark:text-[#0B1322] px-2.5 py-0.5 text-[10px] font-bold">
                      {item.sourceName}
                    </span>
                    <span className="rounded-full bg-[#F3ECE0] dark:bg-[#1E2E4A] px-2.5 py-0.5 text-[10px] font-semibold">
                      {AVAILABILITY_LABEL[item.availabilityType] || item.availabilityType}
                    </span>
                  </div>
                  <h3 className="font-serif-literary text-base font-bold line-clamp-2">
                    {item.title}
                  </h3>
                  <p className="text-xs font-medium text-[#526074] dark:text-[#9FB0C7]">
                    {item.author} • {item.publicationInfo}
                  </p>
                  <p className="text-xs text-[#39485E] dark:text-[#C5D1E2] line-clamp-2">
                    {item.description}
                  </p>
                  <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Karapatan: {item.copyrightStatus}
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-[#EFE7D8] dark:border-[#243554]">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Kategorya para sa pag-import"
                      value={selectedGenres[item.externalId] || item.genreSuggestion}
                      onChange={(e) =>
                        setSelectedGenres((prev) => ({ ...prev, [item.externalId]: e.target.value }))
                      }
                      className="flex-1 rounded-lg border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-2 py-1 text-xs"
                    >
                      {genres.map((g) => (
                        <option key={g.slug} value={g.slug}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                    <a
                      href={item.readingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#142642] dark:text-[#E5A93C] hover:underline shrink-0"
                    >
                      Pinagmulan <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {item.canHostFullText && (
                      <button
                        type="button"
                        disabled={addingId === item.externalId}
                        onClick={() => handleVerifyAndImport(item, "hosted")}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {addingId === item.externalId
                          ? "Bineberipika..."
                          : "Beripikahin at I-host ang Buong Teksto"}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={addingId === item.externalId}
                      onClick={() => handleVerifyAndImport(item, "external")}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#142642] dark:border-[#C68B2C] px-3 py-1.5 text-xs font-semibold"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      Idagdag Bilang{" "}
                      {item.availabilityType === "preview" ? "Pagsulyap" : "Panlabas na Link"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AdminDiscoverPage() {
  return (
    <Suspense fallback={<div className="text-sm">Ikinakarga ang Paghahanap ng Aklat Online...</div>}>
      <DiscoverContent />
    </Suspense>
  );
}
