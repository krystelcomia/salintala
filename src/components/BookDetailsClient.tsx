"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,
  Pencil,
  ShieldCheck,
  Star,
  ThumbsUp,
  Trash2,
  Users,
} from "lucide-react";
import { BookCoverImage } from "./BookCoverImage";
import { useToast } from "./ToastProvider";

interface ChapterMeta {
  id: number;
  chapter_number: number;
  title: string;
  word_count: number;
  estimated_minutes: number;
}

interface ReviewItem {
  id: number;
  user_id: number;
  rating: number;
  comment: string;
  username: string;
  full_name: string;
  created_at: string;
  updated_at: string;
  likes_count: number;
  user_has_liked: number;
}

interface BookDetailPayload {
  book: {
    id: number;
    title: string;
    author: string;
    description: string;
    synopsis: string;
    cover_url: string;
    genre_name: string;
    genre_slug: string;
    publication_year: number | null;
    language: string;
    reading_type: "hosted" | "external" | "preview";
    estimated_reading_minutes: number;
    source_name: string | null;
    source_url: string | null;
    reading_url: string | null;
    copyright_status: string | null;
    license_info: string | null;
    availability_type: string | null;
    is_verified: number | null;
  };
  chapters: ChapterMeta[];
  stats: {
    readers_count: number;
    completed_count: number;
    avg_rating: number | null;
    review_count: number;
  };
  progress: {
    status: "want_to_read" | "reading" | "completed";
    is_favorite: number;
    progress_percent: number;
    current_chapter_number: number;
    last_position_label: string;
  } | null;
  reviews: ReviewItem[];
}

export function BookDetailsClient({
  bookId,
  currentUserId,
  currentUserRole,
}: {
  bookId: number;
  currentUserId: number;
  currentUserRole: "student" | "admin";
}) {
  const { toast } = useToast();
  const [data, setData] = useState<BookDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [editingReview, setEditingReview] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadBook = (trackView = false) => {
    fetch(`/api/books/${bookId}${trackView ? "?trackView=1" : ""}`)
      .then((r) => r.json())
      .then((res) => {
        if (res.error) {
          setError(res.error);
        } else {
          setData(res);
          const own = (res.reviews || []).find((rv: ReviewItem) => rv.user_id === currentUserId);
          if (own) {
            setRating(own.rating);
            setComment(own.comment);
          }
        }
      })
      .catch(() => setError("Hindi maikarga ang mga detalye ng aklat."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadBook(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookId]);

  if (loading) {
    return <div className="h-96 rounded-3xl bg-[#EFE7D8] dark:bg-[#192842] animate-pulse" />;
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-sm text-red-800">
        {error || "Hindi natagpuan ang aklat."}
      </div>
    );
  }

  const { book, chapters, stats, progress, reviews } = data;
  const ownReview = reviews.find((r) => r.user_id === currentUserId);
  const isFavorite = Boolean(progress?.is_favorite);

  const handleLibraryAction = async (payload: { status?: string; isFavorite?: boolean }) => {
    const res = await fetch(`/api/books/${book.id}/library`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      toast(
        payload.isFavorite !== undefined
          ? payload.isFavorite
            ? "Idinagdag sa Mga Paborito."
            : "Inalis sa Mga Paborito."
          : "Na-update ang iyong istante ng pagbabasa.",
        "success"
      );
      loadBook(false);
    } else {
      const err = await res.json();
      toast(err.error || "Hindi nagtagumpay ang pagkilos.", "error");
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const method = ownReview && editingReview ? "PATCH" : "POST";
      const res = await fetch(`/api/books/${book.id}/reviews`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Hindi nai-post ang pagsusuri.", "error");
        return;
      }
      toast(editingReview ? "Na-update ang pagsusuri!" : "Nai-post na ang pagsusuri!", "success");
      setEditingReview(false);
      loadBook(false);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async () => {
    const res = await fetch(`/api/books/${book.id}/reviews`, { method: "DELETE" });
    if (res.ok) {
      toast("Tinanggal ang iyong pagsusuri.", "info");
      setComment("");
      setRating(5);
      setEditingReview(false);
      loadBook(false);
    }
  };

  const handleToggleLike = async (reviewId: number) => {
    const res = await fetch(`/api/books/${book.id}/reviews/${reviewId}/like`, { method: "POST" });
    if (res.ok) {
      loadBook(false);
    }
  };

  const primaryCtaLabel =
    progress?.status === "reading"
      ? `Magpatuloy sa Pagbabasa (${Math.round(progress.progress_percent)}%)`
      : book.reading_type === "hosted"
        ? "Simulang Basahin Online"
        : book.reading_type === "preview"
          ? "Buksan ang Pagsulyap sa Arkibo"
          : "Buksan ang Panlabas na Link sa Pagbabasa";

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <Link
          href={currentUserRole === "admin" ? "/admin/books" : "/student/explore"}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#526074] dark:text-[#9FB0C7] hover:text-[#142642] dark:hover:text-[#E5A93C]"
        >
          <ArrowLeft className="w-4 h-4" />
          Bumalik sa Aklatan
        </Link>
      </div>

      {/* Pangunahing Kard ng Aklat */}
      <section className="rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 sm:p-8 shadow-sm">
        <div className="grid md:grid-cols-12 gap-8">
          <div className="md:col-span-4 lg:col-span-3">
            <div className="aspect-[2/3] rounded-2xl overflow-hidden shadow-lg border border-[#E5DCCB] dark:border-[#243554]">
              <BookCoverImage
                src={book.cover_url}
                title={book.title}
                author={book.author}
                className="w-full h-full"
              />
            </div>
          </div>

          <div className="md:col-span-8 lg:col-span-9 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#F3ECE0] dark:bg-[#1E2E4A] px-3 py-1 text-xs font-bold text-[#142642] dark:text-[#E5A93C]">
                {book.genre_name}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  book.reading_type === "hosted"
                    ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                }`}
              >
                {book.reading_type === "hosted"
                  ? "Buong Tekstong Nakahost sa SalinTala"
                  : book.reading_type === "preview"
                    ? "Awtorisadong Panlabas na Pagsulyap"
                    : "Awtorisadong Panlabas na Link"}
              </span>
              {book.is_verified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/50 px-3 py-1 text-xs font-semibold text-blue-800 dark:text-blue-300">
                  <ShieldCheck className="w-3.5 h-3.5" /> Beripikadong Sanggunian
                </span>
              ) : null}
            </div>

            <div>
              <h1 className="font-serif-literary text-2xl sm:text-4xl font-bold text-[#142642] dark:text-[#FAF6EE] leading-tight">
                {book.title}
              </h1>
              <p className="text-base font-medium text-[#526074] dark:text-[#9FB0C7] mt-1">
                ni {book.author}
              </p>
            </div>

            {/* Mga Sukatan */}
            <div className="flex flex-wrap items-center gap-6 py-3 border-y border-[#EFE7D8] dark:border-[#243554] text-sm">
              <div className="flex items-center gap-1.5">
                <Star className="w-4 h-4 fill-[#C68B2C] text-[#C68B2C]" />
                <span className="font-bold text-[#142642] dark:text-[#FAF6EE]">
                  {stats.avg_rating ? Number(stats.avg_rating).toFixed(1) : "Wala pang marka"}
                </span>
                <span className="text-xs text-[#526074] dark:text-[#9FB0C7]">
                  ({stats.review_count} pagsusuri)
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[#526074] dark:text-[#9FB0C7]">
                <Users className="w-4 h-4 text-[#C68B2C]" />
                <span>
                  <strong className="text-[#142642] dark:text-[#FAF6EE]">{stats.readers_count}</strong>{" "}
                  mambabasang mag-aaral
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[#526074] dark:text-[#9FB0C7]">
                <Clock className="w-4 h-4 text-[#C68B2C]" />
                <span>~{book.estimated_reading_minutes} min na pagbabasa</span>
              </div>

              {book.publication_year && (
                <div className="text-[#526074] dark:text-[#9FB0C7]">
                  Taon:{" "}
                  <strong className="text-[#142642] dark:text-[#FAF6EE]">
                    {book.publication_year}
                  </strong>
                </div>
              )}

              <div className="text-[#526074] dark:text-[#9FB0C7]">
                Wika: <strong className="text-[#142642] dark:text-[#FAF6EE]">{book.language}</strong>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#526074] dark:text-[#9FB0C7]">
                Buod at Pangkalahatang-ideya
              </h2>
              <p className="text-sm sm:text-base text-[#39485E] dark:text-[#D3DFEE] leading-relaxed">
                {book.synopsis || book.description}
              </p>
            </div>

            {/* Pagkilala sa Pinagmulan */}
            <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#243554] p-4 text-xs space-y-1">
              <p className="font-bold text-[#142642] dark:text-[#E5A93C]">
                Pagkilala sa Pinagmulan at Karapatang-ari
              </p>
              <p className="text-[#526074] dark:text-[#9FB0C7]">
                Pinagmulan:{" "}
                <strong>{book.source_name || "Beripikadong Arkibo ng SalinTala"}</strong> •
                Karapatan: <strong>{book.copyright_status || "Pampublikong Domain"}</strong>
              </p>
              {book.license_info && (
                <p className="text-[#526074] dark:text-[#9FB0C7]">{book.license_info}</p>
              )}
              {book.source_url && (
                <a
                  href={book.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#142642] dark:text-[#E5A93C] hover:underline pt-1"
                >
                  Tingnan ang Orihinal na Rekord <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {/* Mga Pindutan ng Aksyon */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={`/read/${book.id}`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:hover:bg-[#B4781A] dark:text-[#0B1322] px-6 py-3 text-sm font-bold text-white shadow-sm transition-colors"
              >
                {book.reading_type === "hosted" ? (
                  <BookOpen className="w-4 h-4" />
                ) : (
                  <ExternalLink className="w-4 h-4" />
                )}
                {primaryCtaLabel}
              </Link>

              <button
                type="button"
                onClick={() => handleLibraryAction({ isFavorite: !isFavorite })}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${
                  isFavorite
                    ? "border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                    : "border-[#E5DCCB] dark:border-[#2C4266] hover:border-[#C68B2C]"
                }`}
              >
                <Heart className={`w-4 h-4 ${isFavorite ? "fill-current" : ""}`} />
                {isFavorite ? "Nasa Paborito" : "Idagdag sa Paborito"}
              </button>

              {progress?.status !== "want_to_read" && progress?.status !== "completed" && (
                <button
                  type="button"
                  onClick={() => handleLibraryAction({ status: "want_to_read" })}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] hover:border-[#C68B2C] px-4 py-3 text-sm font-semibold"
                >
                  <Bookmark className="w-4 h-4 text-[#C68B2C]" />
                  Nais Basahin
                </button>
              )}

              {progress?.status !== "completed" && (
                <button
                  type="button"
                  onClick={() => handleLibraryAction({ status: "completed" })}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] hover:border-emerald-500 px-4 py-3 text-sm font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Markahang Tapos Na
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Talaan ng Nilalaman */}
      {book.reading_type === "hosted" && chapters.length > 0 && (
        <section className="rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif-literary text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
              Talaan ng Nilalaman ({chapters.length} Kabanata / Bahagi)
            </h2>
            {progress && (
              <span className="text-xs font-semibold text-[#B4781A] dark:text-[#E5A93C]">
                Kasalukuyan: Kabanata {progress.current_chapter_number}
              </span>
            )}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {chapters.map((ch) => (
              <Link
                key={ch.id}
                href={`/read/${book.id}?chapter=${ch.chapter_number}`}
                className="rounded-xl bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#243554] hover:border-[#C68B2C] px-4 py-3 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#B4781A] dark:text-[#E5A93C]">
                    Kabanata {ch.chapter_number}
                  </p>
                  <p className="text-sm font-semibold text-[#172030] dark:text-[#F4EFE6] truncate">
                    {ch.title}
                  </p>
                </div>
                <span className="text-[11px] text-[#526074] dark:text-[#9FB0C7] shrink-0">
                  ~{ch.estimated_minutes} min
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Mga Pagsusuri at Komento */}
      <section className="rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-literary text-2xl font-bold text-[#142642] dark:text-[#FAF6EE]">
              Mga Pagsusuri at Komento ng Mag-aaral
            </h2>
            <p className="text-sm text-[#526074] dark:text-[#9FB0C7]">
              Ibahagi ang iyong pananaw tungkol sa akda. Maaaring magsumite ng isang beripikadong
              marka at pagsusuri ang bawat mag-aaral.
            </p>
          </div>
        </div>

        {/* Pormularyo ng Pagsusuri */}
        {!ownReview || editingReview ? (
          <form
            onSubmit={handleReviewSubmit}
            className="rounded-2xl bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#243554] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#142642] dark:text-[#FAF6EE]">
                {editingReview ? "I-edit ang Iyong Pagsusuri" : "Magsulat ng Pagsusuri"}
              </span>
              <div className="flex items-center gap-1" role="radiogroup" aria-label="Marka sa bituin">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} bituin`}
                    className="p-1 focus:outline-none"
                  >
                    <Star
                      className={`w-6 h-6 transition-colors ${
                        star <= rating
                          ? "fill-[#C68B2C] text-[#C68B2C]"
                          : "text-[#C9BEAB] dark:text-[#334669]"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Isulat ang iyong saloobin, pagninilay, o pagsusuring pampanitikan..."
              className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-white dark:bg-[#131E33] px-4 py-3 text-sm focus:border-[#C68B2C] focus:outline-none"
            />

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={submittingReview}
                className="rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-5 py-2.5 text-xs font-bold text-white"
              >
                {submittingReview
                  ? "Sine-save..."
                  : editingReview
                    ? "I-save ang mga Pagbabago"
                    : "I-post ang Pagsusuri"}
              </button>
              {editingReview && (
                <button
                  type="button"
                  onClick={() => setEditingReview(false)}
                  className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] px-4 py-2.5 text-xs font-semibold"
                >
                  Kanselahin
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#C68B2C]/50 p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#142642] dark:text-[#E5A93C]">
              Binigyan mo ang aklat na ito ng {ownReview.rating}/5 bituin.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditingReview(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5DCCB] dark:border-[#2C4266] px-3 py-1.5 text-xs font-semibold"
              >
                <Pencil className="w-3.5 h-3.5" /> I-edit ang Pagsusuri
              </button>
              <button
                type="button"
                onClick={handleDeleteReview}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 text-red-700 dark:border-red-900 dark:text-red-300 px-3 py-1.5 text-xs font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" /> Tanggalin
              </button>
            </div>
          </div>
        )}

        {/* Listahan ng mga Pagsusuri */}
        {reviews.length === 0 ? (
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] py-4">
            Wala pang pagsusuri ng mag-aaral. Maging una sa pagbabahagi ng iyong saloobin!
          </p>
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-2xl border border-[#EFE7D8] dark:border-[#243554] p-4 sm:p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-bold text-[#142642] dark:text-[#FAF6EE]">
                      @{rev.username}
                    </span>
                    <span className="text-xs text-[#526074] dark:text-[#9FB0C7] ml-2">
                      {new Date(rev.created_at + "Z").toLocaleDateString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          s <= rev.rating
                            ? "fill-[#C68B2C] text-[#C68B2C]"
                            : "text-[#D4CAB8] dark:text-[#2D3E5E]"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-[#39485E] dark:text-[#D3DFEE] leading-relaxed">
                  {rev.comment}
                </p>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(rev.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      rev.user_has_liked
                        ? "bg-[#142642] text-white dark:bg-[#C68B2C] dark:text-[#0B1322]"
                        : "bg-[#FAF6EE] dark:bg-[#0E182A] text-[#526074] dark:text-[#9FB0C7] hover:text-[#142642]"
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    Kapaki-pakinabang ({rev.likes_count})
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
