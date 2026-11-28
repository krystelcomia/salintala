"use client";

import React, { useState } from "react";

export interface ChartDatum {
  label: string;
  value: number;
  sublabel?: string;
}

export function HorizontalBarChart({
  data,
  unit = "",
  emptyMessage = "Wala pang naitalang datos.",
  accentColor = "#142642",
}: {
  data: ChartDatum[];
  unit?: string;
  emptyMessage?: string;
  accentColor?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-[#526074] dark:text-[#9FB0C7]">
        {emptyMessage}
      </div>
    );
  }

  const maxVal = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-3">
      {data.map((item, idx) => {
        const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
        return (
          <div
            key={`${item.label}-${idx}`}
            onMouseEnter={() => setHovered(idx)}
            onMouseLeave={() => setHovered(null)}
            className="group"
          >
            <div className="flex items-center justify-between text-xs mb-1 gap-2">
              <span className="font-semibold text-[#172030] dark:text-[#F4EFE6] truncate">
                {item.label}
              </span>
              <span className="font-bold text-[#142642] dark:text-[#E5A93C] shrink-0">
                {item.value}
                {unit}
                {item.sublabel ? ` • ${item.sublabel}` : ""}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#EFE7D8] dark:bg-[#1E2E4A] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${item.value === 0 ? 0 : pct}%`,
                  backgroundColor: hovered === idx ? "#C68B2C" : accentColor,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TrendLineChart({
  data,
  unit = "",
  emptyMessage = "Wala pang naitalang datos ng daloy ng aktibidad.",
}: {
  data: ChartDatum[];
  unit?: string;
  emptyMessage?: string;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-[#526074] dark:text-[#9FB0C7]">
        {emptyMessage}
      </div>
    );
  }

  const width = 520;
  const height = 180;
  const padX = 28;
  const padY = 20;
  const maxVal = Math.max(...data.map((d) => d.value), 1);
  const stepX = data.length > 1 ? (width - padX * 2) / (data.length - 1) : 0;

  const points = data.map((d, i) => {
    const x = data.length === 1 ? width / 2 : padX + i * stepX;
    const y = height - padY - (d.value / maxVal) * (height - padY * 2);
    return { x, y, ...d };
  });

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height - padY} L ${points[0].x.toFixed(1)} ${height - padY} Z`
      : "";

  const activePoint = activeIdx !== null ? points[activeIdx] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
        <defs>
          <linearGradient id="salintalaTrendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C68B2C" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#C68B2C" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.5, 1].map((ratio) => {
          const y = height - padY - ratio * (height - padY * 2);
          return (
            <line
              key={ratio}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="currentColor"
              className="text-[#E5DCCB] dark:text-[#263858]"
              strokeDasharray="4 4"
            />
          );
        })}
        {areaPath && <path d={areaPath} fill="url(#salintalaTrendGrad)" />}
        {points.length > 1 && (
          <path d={linePath} fill="none" stroke="#C68B2C" strokeWidth="2.8" strokeLinecap="round" />
        )}
        {points.map((p, idx) => (
          <g key={`${p.label}-${idx}`}>
            <circle
              cx={p.x}
              cy={p.y}
              r={activeIdx === idx ? 6 : 4}
              fill={activeIdx === idx ? "#142642" : "#C68B2C"}
              stroke="#FFFFFF"
              strokeWidth="2"
              className="cursor-pointer transition-all"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
            />
          </g>
        ))}
      </svg>

      <div className="flex justify-between text-[11px] text-[#526074] dark:text-[#9FB0C7] px-2 mt-1">
        <span>{data[0]?.label}</span>
        {activePoint ? (
          <span className="font-semibold text-[#142642] dark:text-[#E5A93C]">
            {activePoint.label}: {activePoint.value}
            {unit}
          </span>
        ) : (
          <span>Itapat ang cursor para sa detalye</span>
        )}
        <span>{data.length > 1 ? data[data.length - 1]?.label : ""}</span>
      </div>
    </div>
  );
}

export function EngagementSummaryBar({
  segments,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  if (total === 0) {
    return (
      <div className="py-6 text-center text-sm text-[#526074] dark:text-[#9FB0C7]">
        Wala pang naitalang pakikilahok ng mga mag-aaral.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="h-4 w-full rounded-full overflow-hidden flex bg-[#EFE7D8] dark:bg-[#1E2E4A]">
        {segments.map((seg) => {
          const pct = (seg.value / total) * 100;
          if (pct <= 0) return null;
          return (
            <div
              key={seg.label}
              title={`${seg.label}: ${seg.value}`}
              style={{ width: `${pct}%`, backgroundColor: seg.color }}
              className="h-full transition-all duration-300"
            />
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {segments.map((seg) => (
          <div
            key={seg.label}
            className="flex items-center justify-between rounded-xl bg-[#FAF6EE] dark:bg-[#0E182A] px-3 py-2 border border-[#E5DCCB] dark:border-[#243554]"
          >
            <span className="flex items-center gap-2 text-xs font-medium text-[#172030] dark:text-[#F4EFE6]">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
              {seg.label}
            </span>
            <span className="text-xs font-bold text-[#142642] dark:text-[#E5A93C]">{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
