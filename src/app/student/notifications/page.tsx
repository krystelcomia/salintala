"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ArrowRight } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

interface NotificationRow {
  id: number;
  type: string;
  title: string;
  message: string;
  link_url: string;
  is_read: number;
  created_at: string;
}

export default function StudentNotificationsPage() {
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = () => {
    fetch("/api/student/notifications")
      .then((r) => r.json())
      .then((d) => {
        setNotifications(d.notifications || []);
        setUnreadCount(d.unreadCount || 0);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (payload: { notificationId?: number; markAll?: boolean }) => {
    const res = await fetch("/api/student/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      if (payload.markAll) toast("Lahat ng abiso ay minarkahang nabasa na.", "success");
      window.dispatchEvent(new Event("salintala:notifications-updated"));
      load();
    }
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            Mga Abiso
          </h1>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7]">
            Mga balita tungkol sa iyong mga hiling na aklat, bagong nailathalang akda, at anunsyo ng
            aklatan.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markRead({ markAll: true })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2 text-xs font-semibold text-white"
          >
            <CheckCheck className="w-4 h-4" /> Markahang Nabasa Lahat ({unreadCount})
          </button>
        )}
      </div>

      {loading ? (
        <div className="h-44 rounded-2xl bg-[#EFE7D8] dark:bg-[#192842] animate-pulse" />
      ) : notifications.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-10 text-center">
          <Bell className="w-10 h-10 text-[#C68B2C] mx-auto mb-2" />
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7]">Wala pang mga abiso.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                n.is_read === 0
                  ? "bg-white dark:bg-[#16243E] border-[#C68B2C] shadow-xs"
                  : "bg-white/70 dark:bg-[#131E33]/80 border-[#E5DCCB] dark:border-[#243554]"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {n.is_read === 0 && (
                      <span className="h-2 w-2 rounded-full bg-[#C68B2C] shrink-0" />
                    )}
                    <h2 className="text-sm font-bold text-[#142642] dark:text-[#FAF6EE]">
                      {n.title}
                    </h2>
                  </div>
                  <p className="text-sm text-[#39485E] dark:text-[#C5D1E2]">{n.message}</p>
                  <p className="text-[11px] text-[#526074] dark:text-[#9FB0C7]">
                    {new Date(
                      n.created_at.includes("T") ? n.created_at : n.created_at.replace(" ", "T") + "Z"
                    ).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {n.is_read === 0 && (
                    <button
                      type="button"
                      onClick={() => markRead({ notificationId: n.id })}
                      className="rounded-lg border border-[#E5DCCB] dark:border-[#2C4266] px-2.5 py-1 text-xs font-semibold"
                    >
                      Markahang Nabasa
                    </button>
                  )}
                  {n.link_url && (
                    <Link
                      href={n.link_url}
                      onClick={() => {
                        if (n.is_read === 0) markRead({ notificationId: n.id });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Buksan <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
