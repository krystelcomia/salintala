"use client";

import React, { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { jsPDF } from "jspdf";
import { useToast } from "@/components/ToastProvider";

type ReportType = "books" | "students" | "activity" | "requests";

export default function AdminReportsPage() {
  const { toast } = useToast();
  const [type, setType] = useState<ReportType>("books");
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/reports?type=${type}`)
      .then((r) => r.json())
      .then((d) => {
        if (active) setRows(d.rows || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [type]);

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(16);
    doc.text(`SALINTALA Library Report — ${type.toUpperCase()}`, 14, 18);
    doc.setFontSize(9);
    doc.text(`Generated: ${new Date().toLocaleString()} • Total records: ${rows.length}`, 14, 25);

    const headers = rows.length > 0 ? Object.keys(rows[0]).slice(0, 7) : [];
    let y = 34;
    doc.setFont("helvetica", "bold");
    doc.text(headers.join("  |  "), 14, y);
    y += 6;
    doc.setFont("helvetica", "normal");

    for (const row of rows.slice(0, 40)) {
      const line = headers
        .map((h) => String(row[h] ?? "").replace(/\s+/g, " ").slice(0, 24))
        .join("  |  ");
      doc.text(line, 14, y);
      y += 6;
      if (y > 190) {
        doc.addPage();
        y = 20;
      }
    }

    doc.save(`salintala-${type}-report.pdf`);
    toast(`PDF report exported (${rows.length} rows).`, "success");
  };

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-literary text-2xl sm:text-3xl font-bold text-[#142642] dark:text-[#FAF6EE]">
            Reports & Data Exports
          </h1>
          <p className="text-sm text-[#526074] dark:text-[#9FB0C7] mt-1">
            Generate real-time library reports and download in CSV or PDF formats.
          </p>
        </div>
        <div className="flex gap-2.5">
          <a
            href={`/api/admin/reports?type=${type}&format=csv`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#142642] dark:bg-[#C68B2C] dark:text-[#0B1322] px-4 py-2.5 text-xs font-bold text-white"
          >
            <Download className="w-4 h-4" /> Export CSV
          </a>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#142642] dark:border-[#C68B2C] px-4 py-2.5 text-xs font-bold"
          >
            <FileText className="w-4 h-4" /> Export PDF
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "books", label: "Books Performance" },
            { id: "students", label: "Student Accounts" },
            { id: "activity", label: "Reading Activity" },
            { id: "requests", label: "Book Requests" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setType(tab.id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              type === tab.id
                ? "bg-[#142642] text-white dark:bg-[#C68B2C] dark:text-[#0B1322]"
                : "bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-white dark:bg-[#131E33] border border-[#E5DCCB] dark:border-[#243554] overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF6EE] dark:bg-[#0E182A] uppercase text-[#526074]">
              <tr>
                {columns.map((c) => (
                  <th key={c} className="px-4 py-3 whitespace-nowrap">
                    {c.replace(/_/g, " ")}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE7D8] dark:divide-[#243554]">
              {loading ? (
                <tr>
                  <td colSpan={Math.max(1, columns.length)} className="px-4 py-8 text-center">
                    Generating report...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={Math.max(1, columns.length)} className="px-4 py-8 text-center">
                    No records available for this report.
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={i}>
                    {columns.map((c) => (
                      <td key={c} className="px-4 py-2.5 max-w-[220px] truncate">
                        {String(r[c] ?? "—")}
                      </td>
                    ))}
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
