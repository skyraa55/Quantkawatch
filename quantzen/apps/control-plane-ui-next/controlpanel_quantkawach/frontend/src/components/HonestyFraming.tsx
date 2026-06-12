// src/components/HonestyFraming.tsx
//
// Spec §4.3 — Honesty Sidebar
// Persistent right-edge sidebar on every Attack Demo sub-tab.
// Contains:
//   1. NIST PQC Migration Timeline  — with pulsing "Today" dot
//   2. Harvest-Now-Decrypt-Later Math — data lifetime calculation
//
// Both blocks are individually collapsible.
// Data comes from src/config/regulatoryWindows.json so values can be
// updated without touching component code as NIST/RBI guidance evolves.

import { useState } from "react";
import config from "../config/regulatoryWindows.json";

// ─── Types ────────────────────────────────────────────────────────────────────

type TimelineEntry = {
  year: string;
  label: string;
  status: "past" | "today" | "future";
  description: string;
};

type DataRow = {
  label: string;
  value: string;
  highlight: boolean;
};

// ─── Timeline Dot ─────────────────────────────────────────────────────────────

function TimelineDot({ status }: { status: TimelineEntry["status"] }) {
  if (status === "past") {
    return (
      <div className="w-4 h-4 rounded-full bg-emerald-500 flex-shrink-0 mt-0.5" />
    );
  }
  if (status === "today") {
    return (
      <div className="relative flex-shrink-0 mt-0.5">
        {/* Pulsing ring — draws attention per spec */}
        <span className="absolute inset-0 rounded-full bg-orange-400 opacity-40 animate-ping" />
        <div className="relative w-4 h-4 rounded-full bg-orange-500" />
      </div>
    );
  }
  // future
  return (
    <div className="w-4 h-4 rounded-full border-2 border-orange-400 bg-white flex-shrink-0 mt-0.5" />
  );
}

// ─── NIST Timeline Block ───────────────────────────────────────────────────────

function NistTimeline({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const entries = config.nistTimeline as TimelineEntry[];

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Header — click to collapse */}
      <button
        onClick={onToggle}
        className="w-full px-5 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors text-left"
      >
        <div>
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-0.5">
            Spec §4.3 · Regulatory Framing
          </div>
          <div className="text-sm font-extrabold text-slate-900">
            NIST PQC Migration Timeline
          </div>
        </div>
        <span
          className={`material-symbols-outlined text-slate-400 transition-transform duration-200 ${
            collapsed ? "" : "rotate-180"
          }`}
          style={{ fontSize: 18 }}
        >
          expand_more
        </span>
      </button>

      {/* Collapsible body */}
      {!collapsed && (
        <div className="px-5 pb-5">
          <p className="text-[11px] text-slate-400 mb-4 leading-relaxed">
            Regulatory inevitability. Banking infrastructure typically follows NIST + 2–3 years.
          </p>

          {/* Timeline entries */}
          <div className="space-y-4">
            {entries.map((entry, i) => (
              <div key={entry.year} className="flex gap-3">
                {/* Dot + vertical line */}
                <div className="flex flex-col items-center">
                  <TimelineDot status={entry.status} />
                  {i < entries.length - 1 && (
                    <div className="w-px flex-1 mt-1 bg-slate-200 min-h-[20px]" />
                  )}
                </div>
                {/* Content */}
                <div className="pb-3">
                  <div
                    className={`text-sm font-extrabold leading-tight ${
                      entry.status === "today"
                        ? "text-orange-600"
                        : entry.status === "past"
                        ? "text-slate-900"
                        : "text-slate-500"
                    }`}
                  >
                    {entry.label}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                    {entry.description}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Data Lifetime Math Block ──────────────────────────────────────────────────

function DataLifetimeMath({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const { title, subtitle, rows, footnote } = config.dataLifetime as {
    title: string;
    subtitle: string;
    rows: DataRow[];
    footnote: string;
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      {/* Header */}
      <button
        onClick={onToggle}
        className="w-full px-5 py-4 flex items-center justify-between hover:bg-slate-50 transition-colors text-left"
      >
        <div>
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-0.5">
            Spec §4.3 · Harvest-Now-Decrypt-Later
          </div>
          <div className="text-sm font-extrabold text-slate-900">{title}</div>
        </div>
        <span
          className={`material-symbols-outlined text-slate-400 transition-transform duration-200 ${
            collapsed ? "" : "rotate-180"
          }`}
          style={{ fontSize: 18 }}
        >
          expand_more
        </span>
      </button>

      {!collapsed && (
        <div className="px-5 pb-5">
          <p className="text-[11px] text-slate-400 mb-4 leading-relaxed">{subtitle}</p>

          {/* Data rows */}
          <div className="rounded-xl overflow-hidden border border-rose-100 bg-rose-50 mb-4">
            {rows.map((row, i) => (
              <div
                key={row.label}
                className={`flex items-center justify-between px-4 py-2.5 ${
                  i < rows.length - 1 ? "border-b border-rose-100" : ""
                } ${row.highlight ? "bg-rose-100" : ""}`}
              >
                <span
                  className={`text-[12px] font-bold ${
                    row.highlight ? "text-rose-700" : "text-rose-800"
                  }`}
                >
                  {row.label}
                </span>
                <span
                  className={`text-[12px] font-extrabold ${
                    row.highlight ? "text-rose-600 text-[14px]" : "text-rose-700"
                  }`}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          {/* Footnote — spec §4.3 honesty requirement: cannot be omitted */}
          <p className="text-[10px] text-slate-400 leading-relaxed italic">
            {footnote}
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Main Export: HonestyFraming ──────────────────────────────────────────────
// Usage: drop <HonestyFraming /> anywhere — it manages its own collapsed state.

export default function HonestyFraming() {
  const [timelineCollapsed, setTimelineCollapsed] = useState(false);
  const [mathCollapsed, setMathCollapsed] = useState(false);

  return (
    <div className="space-y-4">
      {/* Sticky label */}
      <div className="flex items-center gap-2">
        <span
          className="material-symbols-outlined text-orange-500"
          style={{ fontSize: 16, fontVariationSettings: "'FILL' 1" }}
        >
          info
        </span>
        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
          Honesty Framing
        </span>
      </div>

      <NistTimeline
        collapsed={timelineCollapsed}
        onToggle={() => setTimelineCollapsed((v) => !v)}
      />

      <DataLifetimeMath
        collapsed={mathCollapsed}
        onToggle={() => setMathCollapsed((v) => !v)}
      />

      {/* Citations — spec §4.3: cannot be omitted in production */}
      <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
        <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">
          Citations
        </div>
        <div className="space-y-1.5 text-[10px] text-slate-400 leading-relaxed font-mono">
          <p>
            NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA), FIPS 205 (SLH-DSA).{" "}
            <span className="not-italic font-bold text-slate-500">Aug 2024.</span>
          </p>
          <p>
            Gidney &amp; Ekerå, "How to factor 2048-bit RSA integers in 8 hours using 20 million noisy qubits,"{" "}
            <span className="not-italic font-bold text-slate-500">Quantum 5, 433 (2021).</span>
          </p>
          <p>
            NIST IR 8547 (PQC transition guidance),{" "}
            <span className="not-italic font-bold text-slate-500">2024.</span>
          </p>
          <p>
            CNSA 2.0 (NSA Suite B replacement),{" "}
            <span className="not-italic font-bold text-slate-500">Sep 2022.</span>
          </p>
        </div>
      </div>
    </div>
  );
}