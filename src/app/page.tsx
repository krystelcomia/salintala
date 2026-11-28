import Link from "next/link";
import {
  BookOpen,
  Sparkles,
  ShieldCheck,
  Compass,
  ArrowRight,
  Library,
  GraduationCap,
  ExternalLink,
  ScrollText,
  Search,
  Globe,
  BookMarked,
} from "lucide-react";
import { dbAll, dbGet } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { AppLogo } from "@/components/AppLogo";
import { BookCoverImage } from "@/components/BookCoverImage";

export const dynamic = "force-dynamic";

const HEADER_ARCHIVE_LINKS = [
  {
    label: "Google Books",
    href: "https://www.google.com/search?tbm=bks&q=Panitikang+Pilipino+Tagalog",
  },
  {
    label: "Tagalog Wikisource",
    href: "https://tl.wikisource.org/wiki/Unang_Pahina",
  },
  {
    label: "Project Gutenberg",
    href: "https://www.gutenberg.org/ebooks/search/?query=Tagalog",
  },
  {
    label: "Internet Archive",
    href: "https://archive.org/search?query=subject%3A%22Tagalog%22",
  },
  {
    label: "Open Library",
    href: "https://openlibrary.org/search?q=Tagalog+literature",
  },
];

const HERO_QUICK_LINKS = [
  {
    label: "Kasaysayan sa Google",
    href: "https://www.google.com/search?q=Kasaysayan+ng+Panitikang+Pilipino",
  },
  {
    label: "Mga Akda ni José Rizal",
    href: "https://www.google.com/search?q=Jose+Rizal+Noli+Me+Tangere+El+Filibusterismo",
  },
  {
    label: "Francisco Balagtas",
    href: "https://www.google.com/search?q=Francisco+Balagtas+Florante+at+Laura",
  },
];

const GOOGLE_CURIOSITY_TOPICS = [
  {
    eyebrow: "Kasaysayan ng Panitikan",
    title: "Mula sa Baybayin Hanggang Limbagan",
    summary:
      "Bago pa man dumating ang mga aklat na nakalimbag, ipinapasa na ng ating mga ninuno ang mga epiko, bugtong, at alamat sa pamamagitan ng pasalitang tradisyon at sinaunang sulat-Baybayin.",
    ctaLabel: "Tuklasin sa Google",
    href: "https://www.google.com/search?q=Kasaysayan+ng+Panitikang+Pilipino+Baybayin",
    secondaryLabel: "Sanggunian sa Tagalog Wikisource",
    secondaryHref: "https://tl.wikisource.org/wiki/Kategorya:Panitikan",
  },
  {
    eyebrow: "Mga Nobelang Makabayan",
    title: "Paano Binago ng Noli at Fili ang Pilipinas?",
    summary:
      "Alamin ang makasaysayang konteksto sa likod ng pagkakasulat nina Dr. José Rizal at ng mga unang salin sa Tagalog nina Pascual H. Poblete at Patricio Mariano na gumising sa diwang makabayan.",
    ctaLabel: "Alamin sa Google",
    href: "https://www.google.com/search?q=Jose+Rizal+Noli+Me+Tangere+El+Filibusterismo+Pascual+Poblete",
    secondaryLabel: "Basahin sa Project Gutenberg",
    secondaryHref: "https://www.gutenberg.org/ebooks/author/2183",
  },
  {
    eyebrow: "Awit, Korido, at Tula",
    title: "Ang Lihim sa Saknong ni Francisco Balagtas",
    summary:
      "Tuklasin kung paano ginamit ni Balagtas ang talinghaga sa Kahariang Albanya sa Florante at Laura upang ipahayag ang pag-ibig sa bayan, katarungan, at kagandahang-asal.",
    ctaLabel: "Magbasa pa sa Google",
    href: "https://www.google.com/search?q=Francisco+Balagtas+Florante+at+Laura+kahalagahan",
    secondaryLabel: "Edisyon sa Project Gutenberg",
    secondaryHref: "https://www.gutenberg.org/ebooks/15845",
  },
  {
    eyebrow: "Pampublikong Aklatan sa Google",
    title: "Mga Sinaunang Akdang Tagalog sa Google Books",
    summary:
      "Nais mo bang masilayan ang iba pang biblio-rekord, lumang edisyon, at sanggunian tungkol sa mga manunulat na Pilipino mula noong ika-19 at ika-20 siglo?",
    ctaLabel: "Galugarin sa Google Books",
    href: "https://www.google.com/search?tbm=bks&q=Panitikang+Pilipino+Tagalog",
    secondaryLabel: "Suriin sa Internet Archive",
    secondaryHref: "https://archive.org/search?query=Philippine+literature+Tagalog",
  },
];

const EXTERNAL_LITERARY_GUIDES = [
  {
    source: "Google Search",
    title: "Sulat-Baybayin at Sinaunang Panitikan",
    href: "https://www.google.com/search?q=Sulat+Baybayin+Panitikang+Pilipino",
  },
  {
    source: "Google Books",
    title: "Mga Aklat na Tagalog noong Ika-19 na Siglo",
    href: "https://www.google.com/search?tbm=bks&q=Tagalog+novels+poetry+Philippines",
  },
  {
    source: "Tagalog Wikisource",
    title: "Libreng Mga Akdang Pampublikong Domain",
    href: "https://tl.wikisource.org/wiki/Unang_Pahina",
  },
  {
    source: "Project Gutenberg",
    title: "Koleksiyon ng Mga E-Book sa Wikang Tagalog",
    href: "https://www.gutenberg.org/ebooks/search/?query=Tagalog",
  },
  {
    source: "Internet Archive",
    title: "Mga Na-scan na Pahina at Lumang Edisyon",
    href: "https://archive.org/search?query=subject%3A%22Tagalog%22",
  },
  {
    source: "Open Library",
    title: "Katalogo ng Mga Manunulat na Pilipino",
    href: "https://openlibrary.org/search?q=Philippine+literature",
  },
];

export default async function LandingPage() {
  const user = await getCurrentUser();

  const stats = (await dbGet<{ books_count: number; genres_count: number; chapters_count: number }>(
    `SELECT
       (SELECT COUNT(*) FROM books WHERE publication_status = 'published') AS books_count,
       (SELECT COUNT(*) FROM genres) AS genres_count,
       (SELECT COUNT(*) FROM book_chapters) AS chapters_count`
  )) ?? { books_count: 0, genres_count: 0, chapters_count: 0 };

  const featuredBooks = await dbAll<{
    id: number;
    title: string;
    author: string;
    description: string;
    cover_url: string;
    reading_type: string;
    genre_name: string;
  }>(
    `SELECT b.id, b.title, b.author, b.description, b.cover_url, b.reading_type,
            g.name AS genre_name
     FROM books b
     JOIN genres g ON g.id = b.genre_id
     WHERE b.publication_status = 'published'
     ORDER BY b.is_featured DESC, b.total_views DESC, b.id ASC
     LIMIT 6`
  );

  const genres = await dbAll<{ slug: string; name: string }>(
    "SELECT slug, name FROM genres ORDER BY display_order ASC"
  );

  const portalHref = user ? (user.role === "admin" ? "/admin" : "/student") : "/login";

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EE] dark:bg-[#0B1322]">
      {/* Itaas na Nabigasyon at Malikhaing Ribbon */}
      <header className="sticky top-0 z-30 shadow-xs">
        <div className="bg-[#142642] dark:bg-[#08101E] text-[#E8EEF6] border-b border-[#C68B2C]/30">
          <div className="w-full px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-[#E5A93C] font-medium">
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                Opisyal na Katuwang ng mga Pampublikong Arkibo at Sanggunian Online
              </span>
              <span className="sm:hidden">Pampublikong Arkibo at Sanggunian</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {HEADER_ARCHIVE_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-medium text-[#D3DFEE] hover:text-[#E5A93C] transition-colors"
                >
                  {item.label}
                  <ExternalLink className="w-2.5 h-2.5 opacity-80" />
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-[#FAF6EE]/95 dark:bg-[#0B1322]/95 backdrop-blur-md border-b border-[#E5DCCB] dark:border-[#243554]">
          <div className="w-full px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
            <AppLogo href="/" />

            <nav
              aria-label="Nabigasyon ng Pahina"
              className="hidden lg:flex items-center gap-1 rounded-full bg-white/80 dark:bg-[#131E33]/80 border border-[#E5DCCB] dark:border-[#243554] px-2 py-1 shadow-xs"
            >
              <a
                href="#tampok"
                className="rounded-full px-3 py-1 text-xs font-semibold text-[#142642] dark:text-[#E8EEF6] hover:bg-[#EFE7D8] dark:hover:bg-[#1E3A5F] transition-colors inline-flex items-center gap-1.5"
              >
                <BookMarked className="w-3.5 h-3.5 text-[#C68B2C]" />
                Tampok na Aklat
              </a>
              <a
                href="#mga-tampok"
                className="rounded-full px-3 py-1 text-xs font-semibold text-[#142642] dark:text-[#E8EEF6] hover:bg-[#EFE7D8] dark:hover:bg-[#1E3A5F] transition-colors"
              >
                Mga Kakayahan
              </a>
              <a
                href="#kasaysayan"
                className="rounded-full px-3 py-1 text-xs font-semibold text-[#142642] dark:text-[#E8EEF6] hover:bg-[#EFE7D8] dark:hover:bg-[#1E3A5F] transition-colors"
              >
                Kasaysayan at Google
              </a>
              <a
                href="#mga-kategorya"
                className="rounded-full px-3 py-1 text-xs font-semibold text-[#142642] dark:text-[#E8EEF6] hover:bg-[#EFE7D8] dark:hover:bg-[#1E3A5F] transition-colors"
              >
                Mga Kategorya
              </a>
            </nav>

            <div className="flex items-center gap-2">
              {user ? (
                <Link
                  href={portalHref}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] px-3 py-1.5 text-xs font-semibold text-white transition-colors shadow-xs"
                >
                  Portal ng {user.role === "admin" ? "Tagapangasiwa" : "Mag-aaral"}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#142642] dark:text-[#F4EFE6] hover:bg-[#EFE7D8] dark:hover:bg-[#1A2842] transition-colors"
                  >
                    Mag-sign In
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] px-3 py-1.5 text-xs font-semibold text-white transition-colors shadow-xs"
                  >
                    Pagpaparehistro ng Mag-aaral
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col">
        {/* Seksyon 1: Pangunahing Bahagi (Hero + Apat na Pabalat) */}
        <section
          id="tampok"
          className="w-full border-b border-[#E5DCCB] dark:border-[#243554] bg-[#FAF6EE] dark:bg-[#0B1322]"
        >
          <div className="w-full px-4 sm:px-6 pt-10 pb-12 lg:pt-14 lg:pb-16 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#263858] px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#B4781A] dark:text-[#E5A93C] shadow-xs">
                  <Sparkles className="w-4 h-4" />
                  Digital na Aklatan ng Panitikang Pilipino
                </div>

                <h1 className="font-serif-literary text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight text-[#142642] dark:text-[#FAF6EE] leading-[1.15]">
                  Pinangangalagaan ang Panitikang Pilipino para sa Bawat Henerasyon.
                </h1>

                <p className="font-serif-literary italic text-lg sm:text-xl lg:text-[1.35rem] text-[#B4781A] dark:text-[#E5A93C]">
                  &ldquo;Bawat Kuwento, May Pamana. Bawat Pahina, May Kaalaman.&rdquo;
                </p>

                <p className="text-base sm:text-[17px] text-[#526074] dark:text-[#A9B9CF] max-w-3xl leading-relaxed">
                  Pinagsasama-sama ng SALINTALA ang mga klasikong nobelang Tagalog, epiko, tula,
                  pabula, sanaysay, at mga beripikadong akdang pang-arkibo sa isang maayos at
                  walang-sagabal na plataporma ng pagbabasa para sa mga mag-aaral.
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <Link
                    href={user ? portalHref : "/register"}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:hover:bg-[#B4781A] dark:text-[#0B1322] px-5 py-3 text-sm sm:text-base font-bold text-white shadow-md transition-all"
                  >
                    {user ? "Pumunta sa Aking Dashboard" : "Magsimulang Magbasa nang Libre"}
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href={user ? "/student/explore" : "/login"}
                    className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#2C4266] hover:border-[#C68B2C] px-5 py-3 text-sm sm:text-base font-semibold text-[#142642] dark:text-[#F4EFE6] transition-colors"
                  >
                    <Compass className="w-4 h-4 text-[#C68B2C]" />
                    {user ? "Galugarin ang mga Aklat" : "Mag-sign In Bilang Miyembro"}
                  </Link>
                </div>

                {/* Dagdag na Mabilisang Link Online */}
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs sm:text-sm">
                  <span className="font-semibold text-[#526074] dark:text-[#9FB0C7]">
                    Alamin sa Google:
                  </span>
                  {HERO_QUICK_LINKS.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#263858] hover:border-[#C68B2C] px-3 py-1 font-medium text-[#142642] dark:text-[#E5A93C] transition-colors"
                    >
                      {link.label}
                      <ExternalLink className="w-3 h-3 text-[#C68B2C]" />
                    </a>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-2">
                <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 shadow-xs">
                  <p className="text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#E5A93C]">
                    {stats.books_count}
                  </p>
                  <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
                    Beripikadong Akda
                  </p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 shadow-xs">
                  <p className="text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#E5A93C]">
                    {stats.chapters_count}
                  </p>
                  <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
                    Nakahost na Kabanata
                  </p>
                </div>
                <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 shadow-xs">
                  <p className="text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#E5A93C]">
                    {stats.genres_count}
                  </p>
                  <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
                    Kategoryang Pilipino
                  </p>
                </div>
              </div>
            </div>

            {/* Tanghalan ng Apat na Pabalat ng Aklat */}
            <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-4">
              {featuredBooks.slice(0, 4).map((b, idx) => (
                <Link
                  key={b.id}
                  href={user ? `/books/${b.id}` : "/login"}
                  className={`group rounded-2xl overflow-hidden bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] shadow-md hover:shadow-xl hover:border-[#C68B2C] transition-all ${
                    idx % 2 === 1 ? "lg:translate-y-4" : ""
                  }`}
                >
                  <div className="aspect-[2/3] overflow-hidden bg-[#EFE7D8] dark:bg-[#192842]">
                    <BookCoverImage
                      src={b.cover_url}
                      title={b.title}
                      author={b.author}
                      className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#B4781A] dark:text-[#E5A93C]">
                      {b.genre_name}
                    </p>
                    <p className="font-serif-literary text-sm font-bold text-[#172030] dark:text-[#F4EFE6] line-clamp-1 mt-0.5">
                      {b.title}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Seksyon 2: Mga Kakayahan ng Plataporma */}
        <section
          id="mga-tampok"
          className="w-full border-b border-[#E5DCCB] dark:border-[#243554] bg-[#F3ECE0]/70 dark:bg-[#0E1728]"
        >
          <div className="w-full px-4 sm:px-6 py-10 lg:py-14 space-y-6">
            <div className="space-y-1.5">
              <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#B4781A] dark:text-[#E5A93C]">
                Mga Kakayahan ng Plataporma
              </p>
              <h2 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                Dinisenyo Para sa Masining at Organisadong Pagbabasa
              </h2>
              <p className="text-base text-[#526074] dark:text-[#9FB0C7]">
                Lahat ng kailangan ng mag-aaral at tagapangasiwa upang tuklasin, basahin, at
                pangalagaan ang pamanang panitikan.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 shadow-xs flex flex-col justify-between gap-4">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-[#142642] text-[#E5A93C] flex items-center justify-center mb-4">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif-literary text-lg sm:text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                    Masining na Online Reader
                  </h3>
                  <p className="text-sm sm:text-base text-[#526074] dark:text-[#9FB0C7] mt-2 leading-relaxed">
                    Iangkop ang laki ng teksto, espasyo ng linya, maliwanag o madilim na tema, mga
                    bookmark, at awtomatikong magpatuloy mula sa iyong huling kabanata at posisyon.
                  </p>
                </div>
                <Link
                  href={user ? portalHref : "/register"}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#142642] dark:text-[#E5A93C] hover:underline"
                >
                  Subukan ang Online Reader <ArrowRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 shadow-xs flex flex-col justify-between gap-4">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-[#C68B2C] text-white flex items-center justify-center mb-4">
                    <Library className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif-literary text-lg sm:text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                    Beripikadong Pampublikong Arkibo
                  </h3>
                  <p className="text-sm sm:text-base text-[#526074] dark:text-[#9FB0C7] mt-2 leading-relaxed">
                    Ang bawat babasahin ay sinuri mula sa{" "}
                    <a
                      href="https://www.gutenberg.org/ebooks/search/?query=Tagalog"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#B4781A] dark:text-[#E5A93C] underline underline-offset-2"
                    >
                      Project Gutenberg
                    </a>
                    ,{" "}
                    <a
                      href="https://archive.org/search?query=subject%3A%22Tagalog%22"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#B4781A] dark:text-[#E5A93C] underline underline-offset-2"
                    >
                      Internet Archive
                    </a>
                    ,{" "}
                    <a
                      href="https://tl.wikisource.org/wiki/Unang_Pahina"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#B4781A] dark:text-[#E5A93C] underline underline-offset-2"
                    >
                      Tagalog Wikisource
                    </a>
                    , at{" "}
                    <a
                      href="https://openlibrary.org/search?q=Tagalog+literature"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#B4781A] dark:text-[#E5A93C] underline underline-offset-2"
                    >
                      Open Library
                    </a>{" "}
                    na may malinaw na pagkilala sa karapatang-ari.
                  </p>
                </div>
                <a
                  href="https://www.google.com/search?tbm=bks&q=Panitikang+Pilipino"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#142642] dark:text-[#E5A93C] hover:underline"
                >
                  Maghanap sa Google Books <ExternalLink className="w-4 h-4 text-[#C68B2C]" />
                </a>
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 shadow-xs flex flex-col justify-between gap-4">
                <div>
                  <div className="w-11 h-11 rounded-xl bg-[#1E3A5F] text-[#FAF6EE] flex items-center justify-center mb-4">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <h3 className="font-serif-literary text-lg sm:text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                    Aklatan ng Mag-aaral at Hiling na Aklat
                  </h3>
                  <p className="text-sm sm:text-base text-[#526074] dark:text-[#9FB0C7] mt-2 leading-relaxed">
                    Ayusin ang iyong sariling istante ng mga aklat, subaybayan ang oras ng
                    pagbabasa, magsulat ng 5-bituing pagsusuri, at magmungkahi ng mga nawawalang
                    akdang Pilipino sa mga tagapangasiwa.
                  </p>
                </div>
                <Link
                  href={user ? "/student/requests" : "/login"}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-[#142642] dark:text-[#E5A93C] hover:underline"
                >
                  Magmungkahi ng Aklat <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Seksyon 3: Karagdagang Impormasyon at mga Link sa Google */}
        <section
          id="kasaysayan"
          className="w-full border-b border-[#E5DCCB] dark:border-[#243554] bg-[#FAF6EE] dark:bg-[#0B1322]"
        >
          <div className="w-full px-4 sm:px-6 py-10 lg:py-14 space-y-6">
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 sm:p-8 space-y-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-4xl space-y-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#263858] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#B4781A] dark:text-[#E5A93C]">
                    <ScrollText className="w-3.5 h-3.5" />
                    Dagdag na Kaalaman Tungkol sa SalinTala
                  </span>
                  <h2 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                    Sulyap sa Pamana ng Panitikang Pilipino
                  </h2>
                  <p className="text-base sm:text-[17px] text-[#526074] dark:text-[#9FB0C7] leading-relaxed">
                    Ang pangalang <strong>SalinTala</strong> ay hango sa pagsasalin at pagtatala ng
                    mga kuwentong Pilipino upang hindi mabaon sa limot ang karunungan ng nakaraan.
                    Narito ang ilang kaalamang may direktang link sa Google at mga pampublikong
                    arkibo upang lalong mapukaw ang iyong kuryosidad bago magsimulang magbasa:
                  </p>
                </div>
                <a
                  href="https://www.google.com/search?q=Panitikang+Pilipino"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#2C4266] hover:border-[#C68B2C] px-4 py-2.5 text-sm sm:text-base font-bold text-[#142642] dark:text-[#E5A93C] transition-colors shrink-0"
                >
                  <Search className="w-4 h-4 text-[#C68B2C]" />
                  Maghanap sa Google
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>

              <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-5">
                {GOOGLE_CURIOSITY_TOPICS.map((topic) => (
                  <div
                    key={topic.title}
                    className="rounded-2xl bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#243554] p-5 flex flex-col justify-between gap-4 hover:border-[#C68B2C] transition-colors"
                  >
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#B4781A] dark:text-[#E5A93C]">
                        {topic.eyebrow}
                      </p>
                      <h3 className="font-serif-literary text-lg sm:text-xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                        {topic.title}
                      </h3>
                      <p className="text-sm sm:text-base text-[#39485E] dark:text-[#C5D1E2] leading-relaxed">
                        {topic.summary}
                      </p>
                    </div>
                    <div className="space-y-1.5 pt-2 border-t border-[#E5DCCB] dark:border-[#243554]">
                      <a
                        href={topic.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#142642] dark:text-[#E5A93C] hover:underline"
                      >
                        {topic.ctaLabel}
                        <ExternalLink className="w-3.5 h-3.5 text-[#C68B2C]" />
                      </a>
                      <div>
                        <a
                          href={topic.secondaryHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs sm:text-sm font-medium text-[#526074] dark:text-[#9FB0C7] hover:text-[#B4781A] dark:hover:text-[#E5A93C] hover:underline"
                        >
                          {topic.secondaryLabel}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Karagdagang Direktoryo ng Mga Hyperlink */}
              <div className="rounded-2xl bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#243554] p-5 space-y-3">
                <p className="text-sm font-bold text-[#142642] dark:text-[#E5A93C]">
                  Mga Direktang Sanggunian at Babasahin Online:
                </p>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {EXTERNAL_LITERARY_GUIDES.map((guide) => (
                    <a
                      key={guide.title}
                      href={guide.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#263858] hover:border-[#C68B2C] px-4 py-3 flex items-center justify-between gap-3 transition-colors group"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#B4781A] dark:text-[#E5A93C]">
                          {guide.source}
                        </p>
                        <p className="text-sm font-semibold text-[#172030] dark:text-[#F4EFE6] truncate group-hover:text-[#B4781A] dark:group-hover:text-[#E5A93C]">
                          {guide.title}
                        </p>
                      </div>
                      <ExternalLink className="w-4 h-4 text-[#C68B2C] shrink-0" />
                    </a>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl bg-[#142642] text-[#FAF6EE] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="font-serif-literary text-lg sm:text-xl font-bold text-[#E5A93C]">
                    Para sa mga Mag-aaral at Tagapangasiwa ng Aklatan
                  </p>
                  <p className="text-sm sm:text-base text-[#D3DFEE] leading-relaxed">
                    Maaaring subaybayan ng mga mag-aaral ang kanilang progreso at magmungkahi ng mga
                    bagong aklat, samantalang ang mga tagapangasiwa ay nagpapatibay ng mga
                    beripikado at legal na sanggunian mula sa mga kinikilalang arkibo.
                  </p>
                </div>
                <Link
                  href={user ? portalHref : "/register"}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C68B2C] hover:bg-[#B4781A] px-5 py-3 text-sm sm:text-base font-bold text-[#0B1322] shrink-0 transition-colors"
                >
                  {user ? "Buksan ang Portal" : "Sumali Ngayon"}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Seksyon 4: Mga Kategorya ng Panitikan */}
        <section
          id="mga-kategorya"
          className="w-full border-b border-[#E5DCCB] dark:border-[#243554] bg-[#F3ECE0]/70 dark:bg-[#0E1728]"
        >
          <div className="w-full px-4 sm:px-6 py-10 lg:py-14">
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 sm:p-8 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                <div>
                  <h2 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                    Koleksiyon ng Mga Kategorya
                  </h2>
                  <p className="text-sm sm:text-base text-[#526074] dark:text-[#9FB0C7] mt-1">
                    Tuklasin ang mga klasiko at pang-edukasyong kategorya mula sa pamana ng kulturang
                    Pilipino.
                  </p>
                </div>
                <Link
                  href={user ? "/student/explore" : "/register"}
                  className="text-sm sm:text-base font-semibold text-[#B4781A] dark:text-[#E5A93C] hover:underline inline-flex items-center gap-1.5"
                >
                  Tingnan ang Buong Katalogo <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {genres.map((g) => (
                  <Link
                    key={g.slug}
                    href={user ? `/student/explore?genre=${g.slug}` : "/login"}
                    className="rounded-full bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#263858] hover:border-[#C68B2C] px-4 py-2 text-sm font-semibold text-[#142642] dark:text-[#F4EFE6] transition-colors"
                  >
                    {g.name}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-auto bg-white/80 dark:bg-[#0D1628] py-6">
        <div className="w-full px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#526074] dark:text-[#9FB0C7]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#C68B2C] shrink-0" />
            <span>
              SALINTALA Digital na Aklatan ng Panitikang Pilipino — Pampublikong Domain at
              Awtorisadong Akda Lamang
            </span>
          </div>
          <p>&copy; {new Date().getFullYear()} SALINTALA. Bawat Kuwento, May Pamana.</p>
        </div>
      </footer>
    </div>
  );
}
