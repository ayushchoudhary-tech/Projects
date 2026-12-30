"use client";

import { useState, type ReactNode } from "react";

/**
 * Every chart on this dashboard ships with a table twin. A chart encodes a
 * value as a position or a length, which is exactly what a screen reader, a
 * printout and a colour-blind reader cannot recover — so the numbers are always
 * one tap away rather than living only in the picture.
 */
export default function ChartCard({
  title,
  subtitle,
  children,
  columns,
  rows,
  footnote,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  columns: string[];
  rows: (string | number)[][];
  footnote?: string;
}) {
  const [showTable, setShowTable] = useState(false);

  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-zinc-900">{title}</h2>
          {subtitle && <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{subtitle}</p>}
        </div>
        <button
          onClick={() => setShowTable((v) => !v)}
          aria-expanded={showTable}
          className="shrink-0 rounded-md border border-zinc-200 px-2 py-1 text-[10px] font-semibold text-zinc-500"
        >
          {showTable ? "Chart" : "Data"}
        </button>
      </div>

      <div className="mt-3">
        {showTable ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th
                      key={c}
                      className="border-b border-zinc-200 pb-1.5 pr-3 font-semibold text-zinc-500"
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td
                        key={j}
                        className={`border-b border-zinc-100 py-1.5 pr-3 text-zinc-700 ${
                          j > 0 ? "tabular-nums" : ""
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>

      {footnote && <p className="mt-2 text-[10px] leading-relaxed text-zinc-400">{footnote}</p>}
    </section>
  );
}
