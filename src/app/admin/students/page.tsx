"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, ShieldAlert, UserCheck, UserX, Eye } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { formatReadingDuration } from "@/lib/sanitize";

interface StudentRow {
  id: number;
  full_name: string;
  student_id: string | null;
  email: string;
  username: string;
  status: "active" | "deactivated" | "restricted";
  restriction_reason: string;
  reading_count: number;
  completed_count: number;
  total_reading_seconds: number;
  reviews_count: number;
  created_at: string;
}

export default function AdminStudentsPage() {
  const { toast } = useToast();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (statusFilter !== "all") params.set("status", statusFilter);

    fetch(`/api/admin/students?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setStudents(d.students || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [q, statusFilter]);

  const updateStatus = async (student: StudentRow, nextStatus: "active" | "restricted" | "deactivated") => {
    let restrictionReason = "";
    if (nextStatus === "restricted" || nextStatus === "deactivated") {
      const promptRes = window.prompt(
        `Optional reason for setting ${student.full_name} to ${nextStatus}:`,
        student.restriction_reason || ""
      );
      if (promptRes === null) return;
      restrictionReason = promptRes;
    }

    const res = await fetch(`/api/admin/students/${student.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus, restrictionReason }),
    });
    if (res.ok) {
      toast(`Student account updated to ${nextStatus}.`, "success");
      load();
    } else {
      const err = await res.json();
      toast(err.error || "Update failed.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
          Student Account Management
        </h1>
        <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
          Search student accounts, monitor reading engagement, and manage access statuses.
        </p>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] p-4 flex flex-wrap gap-3">
        <div className="flex-1 min-w-[240px] relative">
          <Search className="w-4 h-4 text-[#526074] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by full name, username, email, or student ID..."
            className="w-full rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E5DCCB] dark:border-[#2C4266] bg-[#FAF6EE] dark:bg-[#0E182A] px-3.5 py-2.5 text-sm"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="restricted">Restricted</option>
          <option value="deactivated">Deactivated</option>
        </select>
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF6EE] dark:bg-[#0E182A] text-xs uppercase text-[#526074] dark:text-[#9FB0C7]">
              <tr>
                <th className="px-4 py-3.5">Student</th>
                <th className="px-4 py-3.5">Student ID</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Reading / Done</th>
                <th className="px-4 py-3.5">Read Time</th>
                <th className="px-4 py-3.5">Registered</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7D8] dark:divide-[#243554]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#526074]">
                    Loading student records...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#526074]">
                    No registered students match your filter.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAF6EE]/60 dark:hover:bg-[#192842]/50">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-[#142642] dark:text-[#FAF6EE]">{s.full_name}</p>
                      <p className="text-xs text-[#526074] dark:text-[#9FB0C7]">
                        @{s.username} • {s.email}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs">{s.student_id || "—"}</td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ${
                          s.status === "active"
                            ? "bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : s.status === "restricted"
                              ? "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
                              : "bg-red-100 text-red-900 dark:bg-red-950/60 dark:text-red-300"
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {s.reading_count} reading • {s.completed_count} completed
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {formatReadingDuration(s.total_reading_seconds)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#526074]">
                      {new Date(s.created_at + "Z").toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/admin/students/${s.id}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-2.5 py-1.5 text-xs font-semibold text-white"
                        >
                          <Eye className="w-3.5 h-3.5" /> Analytics
                        </Link>
                        {s.status !== "active" && (
                          <button
                            type="button"
                            onClick={() => updateStatus(s, "active")}
                            title="Activate account"
                            className="p-1.5 rounded-lg border border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {s.status !== "restricted" && (
                          <button
                            type="button"
                            onClick={() => updateStatus(s, "restricted")}
                            title="Restrict posting"
                            className="p-1.5 rounded-lg border border-amber-300 text-amber-700 hover:bg-amber-50"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {s.status !== "deactivated" && (
                          <button
                            type="button"
                            onClick={() => updateStatus(s, "deactivated")}
                            title="Deactivate account"
                            className="p-1.5 rounded-lg border border-red-300 text-red-700 hover:bg-red-50"
                          >
                            <UserX className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
