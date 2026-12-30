"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  getResources,
  TAG_LABELS,
  tagsForSyllabus,
} from "@/modules/resources/data";
import { filterResources, sortResources } from "@/modules/resources/filter";
import { getSyllabi, getSyllabusById } from "@/modules/syllabus/data";
import { getPatternsForSyllabus } from "@/modules/mock-test/patterns";
import type {
  ResourceCost,
  ResourceMode,
  ResourceType,
  SortKey,
} from "@/modules/resources/types";

const selectCls =
  "rounded-lg border border-zinc-300 bg-white px-2 py-2 text-xs text-zinc-800 focus:outline-none focus:ring-2 focus:ring-emerald-600";

const TYPE_ICON: Record<string, string> = {
  video: "🎬",
  book: "📖",
  pdf: "📄",
  app: "📱",
  website: "🌐",
};

export default function ResourcesPage() {
  const [exam, setExam] = useState("");
  const [tag, setTag] = useState("");
  const [type, setType] = useState("");
  const [cost, setCost] = useState("");
  const [mode, setMode] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("rating");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  // Allow deep-links like /resources?tag=maths (from syllabus subjects) and
  // /resources?exam=nda (from eligibility cards / syllabus headers).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get("tag");
    if (t && TAG_LABELS[t]) setTag(t);
    const e = params.get("exam");
    if (e && getSyllabusById(e)) setExam(e);
  }, []);

  const examSyllabus = exam ? getSyllabusById(exam) : undefined;

  const rows = useMemo(() => {
    const filtered = filterResources(getResources(), {
      tag: tag || undefined,
      anyOfTags: examSyllabus ? tagsForSyllabus(examSyllabus) : undefined,
      type: (type || undefined) as ResourceType | undefined,
      cost: (cost || undefined) as ResourceCost | undefined,
      mode: (mode || undefined) as ResourceMode | undefined,
    });
    return sortResources(filtered, sortKey, sortDir);
  }, [examSyllabus, tag, type, cost, mode, sortKey, sortDir]);

  function header(label: string, key: SortKey) {
    const active = sortKey === key;
    return (
      <button
        onClick={() => {
          if (active) {
            setSortDir(sortDir === "asc" ? "desc" : "asc");
          } else {
            setSortKey(key);
            setSortDir(key === "rating" ? "desc" : "asc");
          }
        }}
        className={`flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide ${
          active ? "text-emerald-800" : "text-zinc-500"
        }`}
      >
        {label}
        {active && <span>{sortDir === "asc" ? "↑" : "↓"}</span>}
      </button>
    );
  }

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="max-w-2xl mx-auto px-4 py-8 pb-16">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-emerald-950">Resource library</h1>
          <Link href="/syllabus" className="text-xs font-semibold text-emerald-700">
            ← Syllabus
          </Link>
        </div>
        <p className="text-xs text-zinc-500 mt-1 leading-relaxed">
          Reputable prep resources mapped to syllabus topics. Ratings are shown
          only when verifiable — we never invent numbers.
        </p>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select
            aria-label="Exam"
            className={`${selectCls} col-span-2 sm:col-span-4`}
            value={exam}
            onChange={(e) => setExam(e.target.value)}
          >
            <option value="">All exams</option>
            {getSyllabi().map((s) => (
              <option key={s.id} value={s.id}>{s.exam}</option>
            ))}
          </select>
          <select aria-label="Topic" className={selectCls} value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">All topics</option>
            {Object.entries(TAG_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select aria-label="Type" className={selectCls} value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            <option value="video">Video</option>
            <option value="book">Book</option>
            <option value="pdf">PDF</option>
            <option value="app">App</option>
            <option value="website">Website</option>
          </select>
          <select aria-label="Cost" className={selectCls} value={cost} onChange={(e) => setCost(e.target.value)}>
            <option value="">Free & paid</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>
          <select aria-label="Mode" className={selectCls} value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="">Online & offline</option>
            <option value="online">Online</option>
            <option value="offline">Offline</option>
          </select>
        </div>

        <p className="mt-3 text-[11px] text-zinc-400">
          {rows.length} resource{rows.length === 1 ? "" : "s"}
          {examSyllabus && ` · ${examSyllabus.exam}`}
          {tag && ` · ${TAG_LABELS[tag]}`}
          {cost && ` · ${cost}`}
          {mode && ` · ${mode}`}
        </p>

        {examSyllabus && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Link
              href={`/syllabus/${examSyllabus.id}`}
              className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700"
            >
              📚 {examSyllabus.exam} syllabus
            </Link>
            {getPatternsForSyllabus(examSyllabus.id).length > 0 && (
              <Link
                href={`/mock-tests?exam=${examSyllabus.id}`}
                className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700"
              >
                📝 Mock tests
              </Link>
            )}
          </div>
        )}

        <div className="mt-2 rounded-xl border border-zinc-200 bg-white overflow-x-auto">
          <table className="w-full min-w-[560px] text-left">
            <thead className="border-b border-zinc-200 bg-zinc-50/60">
              <tr>
                <th className="px-3 py-2.5">{header("Resource", "title")}</th>
                <th className="px-2 py-2.5">{header("Type", "type")}</th>
                <th className="px-2 py-2.5">{header("Cost", "cost")}</th>
                <th className="px-2 py-2.5 text-[11px] font-bold uppercase tracking-wide text-zinc-500">Mode</th>
                <th className="px-3 py-2.5">{header("Rating", "rating")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-zinc-100 last:border-0 align-top">
                  <td className="px-3 py-3">
                    <a
                      href={r.source_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[13px] font-semibold text-emerald-800 leading-snug hover:underline"
                    >
                      {r.title} ↗
                    </a>
                    <p className="text-[11px] text-zinc-500 mt-0.5">{r.provider}</p>
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      {r.subject_tags.map((t) => TAG_LABELS[t] ?? t).join(" · ")}
                    </p>
                    {r.note && (
                      <p className="text-[10px] text-zinc-400 mt-1 italic">{r.note}</p>
                    )}
                  </td>
                  <td className="px-2 py-3 text-xs whitespace-nowrap">
                    {TYPE_ICON[r.type]} {r.type}
                  </td>
                  <td className="px-2 py-3">
                    <span
                      className={`text-[11px] font-bold rounded-full px-2 py-0.5 ${
                        r.cost === "free"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-zinc-100 text-zinc-600"
                      }`}
                    >
                      {r.cost === "free" ? "FREE" : "PAID"}
                    </span>
                  </td>
                  <td className="px-2 py-3 text-xs text-zinc-600">{r.mode}</td>
                  <td className="px-3 py-3">
                    {r.rating !== null ? (
                      <span className="text-xs font-semibold text-amber-600">
                        ★ {r.rating.toFixed(1)}
                        <span className="block text-[9px] font-normal text-zinc-400">
                          {r.rating_source}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-zinc-400">Unrated</span>
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-xs text-zinc-400">
                    No resources match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-[10px] text-zinc-400 leading-relaxed">
          Listings are curated pointers, not endorsements; paid items link to a
          marketplace search, not a specific seller. Ratings appear only with a
          named, dated source.
        </p>
      </div>
    </main>
  );
}
