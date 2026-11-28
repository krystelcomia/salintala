"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  UserCheck,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  ClipboardList,
  MessageSquareQuote,
  Globe2,
  ArrowRight,
} from "lucide-react";
import {
  EngagementSummaryBar,
  HorizontalBarChart,
  TrendLineChart,
} from "@/components/InteractiveCharts";

interface OverviewData {
  summary: {
    total_students: number;
    active_students: number;
    total_books: number;
    total_catalog_books: number;
    books_being_read: number;
    books_completed: number;
    total_reading_sessions: number;
    pending_requests: number;
    total_reviews: number;
  };
  charts: {
    registrationTrends: Array<{ date: string; count: number }>;
    mostReadBooks: Array<{ id: number; title: string; readers_count: number; sessions_count: number }>;
    popularGenres: Array<{ name: string; book_count: number; reader_entries: number }>;
    completionRates: Array<{ id: number; title: string; completion_rate: number; started_count: number }>;
    readingActivityByDay: Array<{ period: string; sessions_count: number; total_seconds: number }>;
    engagementBreakdown: {
      reading_count: number;
      completed_count: number;
      want_to_read_count: number;
      favorites_count: number;
    };
  };
  recentLogs: Array<{
    id: number;
    admin_name: string;
    action: string;
    details: string;
    created_at: string;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-28 rounded-3xl bg-[#EFE7D8] dark:bg-[#192842]" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842]" />
          ))}
        </div>
      </div>
    );
  }

  const s = data.summary;
  const kpis = [
    { label: "Nakarehistrong Mag-aaral", value: s.total_students, icon: Users, href: "/admin/students" },
    { label: "Aktibong Mag-aaral", value: s.active_students, icon: UserCheck, href: "/admin/students" },
    { label: "Nailathalang Aklat", value: s.total_books, icon: BookOpen, href: "/admin/books" },
    { label: "Mga Aklat na Binabasa", value: s.books_being_read, icon: BookOpenCheck, href: "/admin/activity" },
    { label: "Mga Natapos na Aklat", value: s.books_completed, icon: CheckCircle2, href: "/admin/activity" },
    { label: "Mga Sesyon ng Pagbabasa", value: s.total_reading_sessions, icon: Clock, href: "/admin/analytics" },
    { label: "Nakabinbing Hiling", value: s.pending_requests, icon: ClipboardList, href: "/admin/requests" },
    { label: "Mga Pagsusuri ng Mag-aaral", value: s.total_reviews, icon: MessageSquareQuote, href: "/admin/reviews" },
  ];

  return (
    <div className="space-y-8">
      <div className="rounded-3xl bg-gradient-to-r from-[#142642] to-[#1E3A5F] text-[#FAF6EE] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#E5A93C]">
            Pangangasiwa ng SALINTALA
          </p>
          <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold mt-1">
            Pangkalahatang-ideya ng Aklatan at Direktang Analitika
          </h1>
          <p className="text-sm text-[#D3DFEE] mt-1">
            Ang lahat ng sukatang ito ay kinukuha nang direkta mula sa totoong talaan ng mga
            mag-aaral, aklat, at sesyon ng pagbabasa.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/admin/discover"
            className="inline-flex items-center gap-2 rounded-xl bg-[#C68B2C] hover:bg-[#B4781A] px-4 py-2.5 text-xs font-bold text-[#0B1322]"
          >
            <Globe2 className="w-4 h-4" /> Maghanap ng Aklat Online
          </Link>
          <Link
            href="/admin/books"
            className="inline-flex items-center gap-2 rounded-xl bg-white/15 hover:bg-white/25 px-4 py-2.5 text-xs font-semibold text-white"
          >
            Pamahalaan ang Katalogo <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 8 Kard ng Sukatan */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              href={kpi.href}
              className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] hover:border-[#C68B2C] p-5 shadow-xs transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#526074] dark:text-[#9FB0C7]">
                  {kpi.label}
                </span>
                <Icon className="w-4 h-4 text-[#C68B2C]" />
              </div>
              <p className="mt-2 text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
                {kpi.value}
              </p>
            </Link>
          );
        })}
      </section>

      {/* Mga Tsart */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
          <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
            Daloy ng Pagpaparehistro ng Mag-aaral
          </h2>
          <TrendLineChart
            data={data.charts.registrationTrends.map((d) => ({ label: d.date, value: d.count }))}
            unit=" mag-aaral"
            emptyMessage="Wala pang naitalang pagpaparehistro ng mag-aaral."
          />
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
          <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
            Buwanang Aktibidad sa Pagbabasa (Mga Sesyon)
          </h2>
          <TrendLineChart
            data={data.charts.readingActivityByDay.map((d) => ({
              label: d.period,
              value: d.sessions_count,
            }))}
            unit=" sesyon"
            emptyMessage="Wala pang naitalang sesyon ng pagbabasa."
          />
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
          <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
            Pinakamaraming Nagbasang Aklat
          </h2>
          <HorizontalBarChart
            data={data.charts.mostReadBooks.map((b) => ({
              label: b.title,
              value: b.readers_count,
              sublabel: `${b.sessions_count} sesyon`,
            }))}
            unit=" mambabasa"
          />
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
          <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
            Pinakasikat na mga Kategorya
          </h2>
          <HorizontalBarChart
            data={data.charts.popularGenres.map((g) => ({
              label: g.name,
              value: g.reader_entries,
              sublabel: `${g.book_count} aklat`,
            }))}
            unit=" pagbasa"
            accentColor="#C68B2C"
          />
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
          <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
            Mga Aklat na May Pinakamataas na Antas ng Pagtatapos
          </h2>
          <HorizontalBarChart
            data={data.charts.completionRates.map((c) => ({
              label: c.title,
              value: c.completion_rate,
              sublabel: `${c.started_count} nagsimula`,
            }))}
            unit="%"
            accentColor="#10B981"
          />
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
          <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
            Pagkakahati ng Pakikilahok ng Mag-aaral
          </h2>
          <EngagementSummaryBar
            segments={[
              {
                label: "Kasalukuyang Binabasa",
                value: data.charts.engagementBreakdown.reading_count,
                color: "#142642",
              },
              {
                label: "Tapos Na",
                value: data.charts.engagementBreakdown.completed_count,
                color: "#10B981",
              },
              {
                label: "Nais Basahin",
                value: data.charts.engagementBreakdown.want_to_read_count,
                color: "#C68B2C",
              },
              {
                label: "Nasa Paborito",
                value: data.charts.engagementBreakdown.favorites_count,
                color: "#E11D48",
              },
            ]}
          />
        </div>
      </section>

      {/* Kamakailang Talaan ng Aktibidad */}
      <section className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif-literary text-lg font-bold text-[#142642] dark:text-[#FAF6EE]">
            Kamakailang Aktibidad sa Pangangasiwa
          </h2>
          <Link
            href="/admin/settings"
            className="text-xs font-semibold text-[#B4781A] dark:text-[#E5A93C] hover:underline"
          >
            Buong Talaan ng Pagsusuri
          </Link>
        </div>
        {data.recentLogs.length === 0 ? (
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7]">
            Wala pang naitalang aksyon ng tagapangasiwa.
          </p>
        ) : (
          <div className="divide-y divide-[#EFE7D8] dark:divide-[#243554] text-sm">
            {data.recentLogs.map((log) => (
              <div key={log.id} className="py-2.5 flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#142642] dark:text-[#E5A93C]">{log.action}</span>{" "}
                  <span className="text-[#39485E] dark:text-[#C5D1E2]">— {log.details}</span>
                </div>
                <span className="text-xs text-[#526074] dark:text-[#9FB0C7]">
                  {log.admin_name} • {new Date(log.created_at + "Z").toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
