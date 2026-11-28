"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Megaphone, ArrowRight } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

interface AdminNotificationRow {
  id: number;
  title: string;
  message: string;
  link_url: string;
  is_read: number;
  created_at: string;
}

export default function AdminNotificationsPage() {
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<AdminNotificationRow[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const load = () => {
    fetch("/api/admin/notifications")
      .then((r) => r.json())
      .then((d) => {
        setNotifications(d.notifications || []);
        setUnreadCount(d.unreadCount || 0);
      });
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (payload: { notificationId?: number; markAll?: boolean }) => {
    await fetch("/api/admin/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    window.dispatchEvent(new Event("salintala:notifications-updated"));
    load();
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, message }),
      });
      if (res.ok) {
        toast("Naipadala ang anunsyo sa lahat ng aktibong mag-aaral!", "success");
        setTitle("");
        setMessage("");
      } else {
        toast("Hindi maipadala ang anunsyo.", "error");
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            Mga Abiso at Anunsyo ng Tagapangasiwa
          </h1>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
            Subaybayan ang mga pagpaparehistro ng mag-aaral, hiling na aklat, pagsusuri, o magpadala
            ng pangkalahatang anunsyo.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markRead({ markAll: true })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2 text-xs font-bold text-white"
          >
            <CheckCheck className="w-4 h-4" /> Markahang Nabasa Lahat ({unreadCount})
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleBroadcast}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-6 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-[#C68B2C]" />
            <h2 className="font-serif-literary text-lg font-bold">
              Magpadala ng Anunsyo sa mga Mag-aaral
            </h2>
          </div>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Pamagat ng anunsyo (hal., Buwan ng Wika Reading Event)"
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
          <textarea
            required
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Isulat ang mensaheng ipapadala sa lahat ng aktibong account ng mag-aaral..."
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={sending}
            className="w-full rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] py-2.5 text-xs font-bold text-white"
          >
            {sending ? "Ipinapadala..." : "Ipadala ang Anunsyo"}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          {notifications.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] p-8 text-center">
              <Bell className="w-8 h-8 text-[#C68B2C] mx-auto mb-2" />
              <p className="text-sm text-[#526074]">Wala pang abiso para sa tagapangasiwa.</p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-2xl border p-4 flex items-start justify-between gap-3 ${
                  n.is_read === 0
                    ? "bg-white dark:bg-[#16243E] border-[#C68B2C]"
                    : "bg-white/75 dark:bg-[#131E33] border-[#E5DCCB] dark:border-[#243554]"
                }`}
              >
                <div className="space-y-1">
                  <p className="text-sm font-bold">{n.title}</p>
                  <p className="text-xs text-[#39485E] dark:text-[#C5D1E2]">{n.message}</p>
                  <p className="text-[11px] text-[#526074]">
                    {new Date(
                      n.created_at.includes("T") ? n.created_at : n.created_at.replace(" ", "T") + "Z"
                    ).toLocaleString()}
                  </p>
                </div>
                {n.link_url && (
                  <Link
                    href={n.link_url}
                    onClick={() => markRead({ notificationId: n.id })}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-3 py-1.5 text-xs font-semibold text-white shrink-0"
                  >
                    Buksan <ArrowRight className="w-3 h-3" />
                  </Link>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
