"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getCurrentUser } from "@/modules/auth/storage";
import {
  daysSinceVerified,
  getSyllabusById,
  STALE_AFTER_DAYS,
  subjectStats,
  syllabusStats,
  topicKey,
} from "@/modules/syllabus/data";
import {
  loadProgress,
  saveProgress,
  toggleTopic,
} from "@/modules/syllabus/progress";
import type {
  SyllabusPaper,
  SyllabusSubject,
  TopicProgress,
} from "@/modules/syllabus/types";
import { tagsForSyllabusSubject, TAG_LABELS } from "@/modules/resources/data";
import { getPatternsForSyllabus } from "@/modules/mock-test/patterns";

function SubjectBlock({
  syllabusId,
  paper,
  subject,
  progress,
  onToggle,
  canTrack,
}: {
  syllabusId: string;
  paper: SyllabusPaper;
  subject: SyllabusSubject;
  progress: TopicProgress;
  onToggle: (key: string) => void;
  canTrack: boolean;
}) {
  const [open, setOpen] = useState(false);
  const stats = subjectStats(syllabusId, paper.name, subject, progress);
  return (
    <div className="rounded-lg border border-zinc-200 bg-white overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-2 px-3 py-3 text-left"
      >
        <div>
          <p className="text-sm font-semibold text-zinc-900">{subject.name}</p>
          {subject.weightage && (
            <p className="text-[11px] text-emerald-700 mt-0.5">
              Weightage: {subject.weightage}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {canTrack && (
            <span className="text-[11px] text-zinc-400">
              {stats.done}/{stats.total}
            </span>
          )}
          <span className="text-zinc-400 text-xs">{open ? "▲" : "▼"}</span>
        </div>
      </button>
      {open && tagsForSyllabusSubject(subject.name).length > 0 && (
        <div className="border-t border-zinc-100 px-3 py-2 flex flex-wrap gap-1.5">
          {tagsForSyllabusSubject(subject.name).map((tag) => (
            <Link
              key={tag}
              href={`/resources?tag=${tag}`}
              className="text-[10px] font-semibold rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 px-2 py-1"
            >
              📚 {TAG_LABELS[tag] ?? tag} resources
            </Link>
          ))}
        </div>
      )}
      {open && (
        <ul className="border-t border-zinc-100 px-3 py-2 space-y-1">
          {subject.topics.map((topic) => {
            const key = topicKey(syllabusId, paper.name, subject.name, topic);
            const done = !!progress[key];
            return (
              <li key={key}>
                <label className="flex items-start gap-2.5 py-1.5 text-[13px] leading-snug text-zinc-700">
                  <input
                    type="checkbox"
                    checked={done}
                    disabled={!canTrack}
                    onChange={() => onToggle(key)}
                    className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-700"
                  />
                  <span className={done ? "line-through text-zinc-400" : ""}>
                    {topic}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function SyllabusDetailPage() {
  const params = useParams<{ id: string }>();
  const syllabus = getSyllabusById(params.id);
  const [progress, setProgress] = useState<TopicProgress>({});
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    const user = getCurrentUser();
    if (user) {
      setEmail(user.email);
      setProgress(loadProgress(user.email));
    }
  }, []);

  if (!syllabus) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center bg-zinc-50 px-6">
        <p className="text-sm text-zinc-600">Syllabus not found.</p>
        <Link href="/syllabus" className="mt-3 text-sm font-semibold text-emerald-700">
          ← All syllabi
        </Link>
      </main>
    );
  }

  const stats = syllabusStats(syllabus, progress);
  const age = daysSinceVerified(syllabus);
  const stale = age > STALE_AFTER_DAYS;

  function onToggle(key: string) {
    if (!email) return;
    const next = toggleTopic(progress, key);
    setProgress(next);
    saveProgress(email, next);
  }

  return (
    <main className="flex-1 bg-zinc-50">
      <div className="max-w-md mx-auto px-5 py-8 pb-16">
        <Link href="/syllabus" className="text-xs font-semibold text-emerald-700">
          ← All syllabi
        </Link>
        <div className="mt-2 flex items-start justify-between gap-3">
          <h1 className="text-xl font-bold text-emerald-950 leading-snug">
            {syllabus.exam}
          </h1>
          <span
            className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${
              stale ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
            }`}
            title={`Verified ${syllabus.last_verified} (${age} days ago)`}
          >
            {stale ? "⚠ NEEDS RE-VERIFICATION" : `✓ Verified ${syllabus.last_verified}`}
          </span>
        </div>

        {syllabus.selection_note && (
          <p className="mt-2 text-[11px] text-zinc-500 leading-relaxed">
            {syllabus.selection_note}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={`/resources?exam=${syllabus.id}`}
            className="text-xs font-semibold rounded-lg border border-emerald-300 bg-white text-emerald-700 px-3 py-1.5"
          >
            📖 Resources for this exam
          </Link>
          {getPatternsForSyllabus(syllabus.id).length > 0 && (
            <Link
              href={`/mock-tests?exam=${syllabus.id}`}
              className="text-xs font-semibold rounded-lg border border-emerald-300 bg-white text-emerald-700 px-3 py-1.5"
            >
              📝 Mock tests
            </Link>
          )}
        </div>

        {email ? (
          stats.total > 0 && (
            <div className="mt-4 rounded-xl bg-emerald-900 text-emerald-50 p-4">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-semibold">Your progress</span>
                <span>
                  {stats.done}/{stats.total} topics · {stats.percent}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-emerald-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all"
                  style={{ width: `${stats.percent}%` }}
                />
              </div>
            </div>
          )
        ) : (
          <p className="mt-4 rounded-xl border border-zinc-200 bg-white text-xs text-zinc-500 p-3">
            <Link href="/login" className="font-semibold text-emerald-700">
              Log in
            </Link>{" "}
            to tick topics and track your coverage.
          </p>
        )}

        {syllabus.papers.map((paper) => (
          <section key={paper.name} className="mt-6">
            <h2 className="text-sm font-bold text-emerald-900">{paper.name}</h2>
            <p className="text-[11px] text-zinc-500 mt-0.5 mb-3">
              {[
                paper.marks !== undefined && `${paper.marks} marks`,
                paper.questions !== undefined && `${paper.questions} questions`,
                paper.duration_minutes !== undefined &&
                  `${paper.duration_minutes} min`,
                paper.standard,
              ]
                .filter(Boolean)
                .join(" · ")}
              {paper.negative_marking && (
                <span className="block mt-0.5 text-red-500/80">
                  − {paper.negative_marking}
                </span>
              )}
            </p>
            <div className="space-y-2">
              {paper.subjects.map((subject) => (
                <SubjectBlock
                  key={subject.name}
                  syllabusId={syllabus.id}
                  paper={paper}
                  subject={subject}
                  progress={progress}
                  onToggle={onToggle}
                  canTrack={!!email}
                />
              ))}
            </div>
          </section>
        ))}

        <div className="mt-8 rounded-lg border border-zinc-200 bg-white p-3 text-[10px] text-zinc-400 leading-relaxed">
          Source:{" "}
          <a
            href={syllabus.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline text-zinc-500"
          >
            {new URL(syllabus.source_url).hostname}
          </a>
          <span className="block mt-1">{syllabus.source_section}</span>
          <span className="block mt-1">
            Last verified {syllabus.last_verified} ({age} days ago).
          </span>
          {syllabus.verification_note && (
            <span className="block mt-1 text-amber-600/90">
              ⚠ {syllabus.verification_note}
            </span>
          )}
        </div>
      </div>
    </main>
  );
}
