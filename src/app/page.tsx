import Link from "next/link";
import { BookOpen, Sparkles, ShieldCheck, Compass, ArrowRight, Library, GraduationCap } from "lucide-react";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { AppLogo } from "@/components/AppLogo";
import { BookCoverImage } from "@/components/BookCoverImage";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const user = await getCurrentUser();
  const db = getDb();

  const stats = db
    .prepare(`
      SELECT
        (SELECT COUNT(*) FROM books WHERE publication_status = 'published') AS books_count,
        (SELECT COUNT(*) FROM genres) AS genres_count,
        (SELECT COUNT(*) FROM book_chapters) AS chapters_count
    `)
    .get() as { books_count: number; genres_count: number; chapters_count: number };

  const featuredBooks = db
    .prepare(`
      SELECT b.id, b.title, b.author, b.description, b.cover_url, b.reading_type,
             g.name AS genre_name
      FROM books b
      JOIN genres g ON g.id = b.genre_id
      WHERE b.publication_status = 'published'
      ORDER BY b.is_featured DESC, b.total_views DESC, b.id ASC
      LIMIT 6
    `)
    .all() as Array<{
    id: number;
    title: string;
    author: string;
    description: string;
    cover_url: string;
    reading_type: string;
    genre_name: string;
  }>;

  const genres = db
    .prepare("SELECT slug, name FROM genres ORDER BY display_order ASC")
    .all() as Array<{ slug: string; name: string }>;

  const portalHref = user ? (user.role === "admin" ? "/admin" : "/student") : "/login";

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF6EE] dark:bg-[#0B1322]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#FAF6EE]/90 dark:bg-[#0B1322]/90 backdrop-blur-md border-b border-[#E5DCCB] dark:border-[#243554]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          <AppLogo href="/" />
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                href={portalHref}
                className="inline-flex items-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2.5 text-sm font-semibold text-white transition-colors shadow-sm"
              >
                Open {user.role === "admin" ? "Admin" : "Student"} Portal
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-[#142642] dark:text-[#F4EFE6] hover:bg-[#EFE7D8] dark:hover:bg-[#1A2842] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2.5 text-sm font-semibold text-white transition-colors shadow-sm"
                >
                  Student Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E5DCCB] dark:border-[#243554]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#263858] px-3.5 py-1.5 text-xs font-semibold text-[#B4781A] dark:text-[#E5A93C] shadow-xs">
              <Sparkles className="w-3.5 h-3.5" />
              Digital Filipino Reading Library
            </div>

            <h1 className="font-serif-literary text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#142642] dark:text-[#FAF6EE] leading-[1.12]">
              Preserving Filipino Literature for Every Generation.
            </h1>

            <p className="font-serif-literary italic text-lg sm:text-xl text-[#B4781A] dark:text-[#E5A93C]">
              &ldquo;Bawat Kuwento, May Pamana. Bawat Pahina, May Kaalaman.&rdquo;
            </p>

            <p className="text-base sm:text-lg text-[#526074] dark:text-[#A9B9CF] max-w-2xl leading-relaxed">
              SALINTALA brings classic Tagalog novels, epics, poetry, fables, essays, and verified
              archival works together in an authentic, distraction-free student reading platform.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                href={user ? portalHref : "/register"}
                className="inline-flex items-center gap-2 rounded-xl bg-[#142642] hover:bg-[#1E3A5F] dark:bg-[#C68B2C] dark:hover:bg-[#B4781A] dark:text-[#0B1322] px-6 py-3.5 text-sm font-bold text-white shadow-md transition-all"
              >
                {user ? "Go to My Dashboard" : "Start Reading Free"}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href={user ? "/student/explore" : "/login"}
                className="inline-flex items-center gap-2 rounded-xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#2C4266] hover:border-[#C68B2C] px-6 py-3.5 text-sm font-semibold text-[#142642] dark:text-[#F4EFE6] transition-colors"
              >
                <Compass className="w-4 h-4 text-[#C68B2C]" />
                {user ? "Explore Books" : "Member Sign In"}
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 max-w-lg">
              <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-3.5">
                <p className="text-2xl font-bold text-[#142642] dark:text-[#E5A93C]">
                  {stats.books_count}
                </p>
                <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">Verified Titles</p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-3.5">
                <p className="text-2xl font-bold text-[#142642] dark:text-[#E5A93C]">
                  {stats.chapters_count}
                </p>
                <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">Hosted Chapters</p>
              </div>
              <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-3.5">
                <p className="text-2xl font-bold text-[#142642] dark:text-[#E5A93C]">
                  {stats.genres_count}
                </p>
                <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">Filipino Genres</p>
              </div>
            </div>
          </div>

          {/* Showcase Book Stack */}
          <div className="lg:col-span-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-4">
            {featuredBooks.slice(0, 4).map((b, idx) => (
              <Link
                key={b.id}
                href={user ? `/books/${b.id}` : "/login"}
                className={`group rounded-2xl overflow-hidden bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] shadow-md hover:shadow-xl transition-all ${
                  idx % 2 === 1 ? "lg:translate-y-4" : ""
                }`}
              >
                <div className="aspect-[2/3] overflow-hidden">
                  <BookCoverImage
                    src={b.cover_url}
                    title={b.title}
                    author={b.author}
                    className="w-full h-full group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#B4781A] dark:text-[#E5A93C]">
                    {b.genre_name}
                  </p>
                  <p className="font-serif-literary text-xs font-bold text-[#172030] dark:text-[#F4EFE6] line-clamp-1 mt-0.5">
                    {b.title}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        <div className="grid md:grid-cols-3 gap-6">
          <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 shadow-xs">
            <div className="w-11 h-11 rounded-xl bg-[#142642] text-[#E5A93C] flex items-center justify-center mb-4">
              <BookOpen className="w-5 h-5" />
            </div>
            <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
              Immersive Online Reader
            </h2>
            <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-2 leading-relaxed">
              Customize typography, line spacing, light or dark reading themes, bookmarks, and
              automatically resume from your exact chapter and scroll position.
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 shadow-xs">
            <div className="w-11 h-11 rounded-xl bg-[#C68B2C] text-white flex items-center justify-center mb-4">
              <Library className="w-5 h-5" />
            </div>
            <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
              Verified Public-Domain Archives
            </h2>
            <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-2 leading-relaxed">
              Every reading material is verified from Project Gutenberg, Internet Archive, Tagalog
              Wikisource, and Open Library with clear copyright and source attribution.
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 shadow-xs">
            <div className="w-11 h-11 rounded-xl bg-[#1E3A5F] text-[#FAF6EE] flex items-center justify-center mb-4">
              <GraduationCap className="w-5 h-5" />
            </div>
            <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
              Student Library & Book Requests
            </h2>
            <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-2 leading-relaxed">
              Organize your personal shelves, track reading time, write 5-star reviews, and request
              missing Filipino works directly from library administrators.
            </p>
          </div>
        </div>

        {/* Genre Chips */}
        <div className="rounded-3xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-serif-literary text-2xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                Koleksiyon ng Mga Kategorya
              </h2>
              <p className="text-sm text-[#526074] dark:text-[#9FB0C7]">
                Explore classic and educational genres across Philippine heritage.
              </p>
            </div>
            <Link
              href={user ? "/student/explore" : "/register"}
              className="text-sm font-semibold text-[#B4781A] dark:text-[#E5A93C] hover:underline inline-flex items-center gap-1"
            >
              Browse Full Catalog <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {genres.map((g) => (
              <Link
                key={g.slug}
                href={user ? `/student/explore?genre=${g.slug}` : "/login"}
                className="rounded-full bg-[#FAF6EE] dark:bg-[#0E182A] border border-[#E5DCCB] dark:border-[#263858] hover:border-[#C68B2C] px-4 py-2 text-xs font-semibold text-[#142642] dark:text-[#F4EFE6] transition-colors"
              >
                {g.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-[#E5DCCB] dark:border-[#243554] bg-white/70 dark:bg-[#0D1628] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#526074] dark:text-[#9FB0C7]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#C68B2C]" />
            <span>SALINTALA Digital Filipino Reading Library — Public-Domain & Authorized Works Only</span>
          </div>
          <p>&copy; {new Date().getFullYear()} SALINTALA. Bawat Kuwento, May Pamana.</p>
        </div>
      </footer>
    </div>
  );
}
