import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FileText, Layers, Plus, Target } from "lucide-react";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { isSupabaseConfigured } from "@/lib/db/config";
import type {
  DiagnosticAttempt,
  GapSeverity,
  KnowledgeGap,
  StudyDocument,
} from "@/lib/db/types";
import { Navbar } from "@/components/Navbar";
import { ScoreSummary } from "@/components/ScoreSummary";
import { GapCard } from "@/components/GapCard";

export const dynamic = "force-dynamic";

const SEVERITY_RANK: Record<GapSeverity, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [docsRes, attemptsRes, gapsRes] = await Promise.all([
    supabase
      .from("study_documents")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("diagnostic_attempts")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("knowledge_gaps")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const documents = (docsRes.data ?? []) as StudyDocument[];
  const attempts = (attemptsRes.data ?? []) as DiagnosticAttempt[];
  const gaps = (gapsRes.data ?? []) as KnowledgeGap[];

  const activeGaps = gaps
    .filter((g) => g.status !== "resolved")
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity])
    .slice(0, 4);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar userEmail={user.email} />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Student Readiness Overview
            </p>
            <h1 className="font-editorial mt-1 text-3xl font-semibold text-slate-900">
              Diagnostic Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review active knowledge gaps ranked by severity, or test yourself on indexed notes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/materials"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-all duration-150 hover:bg-slate-50 active:scale-[0.99]"
            >
              <Plus className="h-4 w-4" />
              Add Study Notes
            </Link>
            <Link
              href="/diagnostic"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99]"
            >
              <Target className="h-4 w-4" />
              Start Diagnostic
            </Link>
          </div>
        </section>

        <ScoreSummary
          attempts={attempts}
          gaps={gaps}
          documentCount={documents.length}
        />

        <div className="grid gap-8 lg:grid-cols-12">
          <section className="space-y-4 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial flex items-center gap-2 text-lg font-semibold text-slate-900">
                <Layers className="h-4 w-4 text-slate-500" />
                Active Knowledge Gaps
              </h2>
              <Link
                href="/gaps"
                className="text-xs font-semibold text-slate-700 transition-colors hover:text-slate-900 hover:underline"
              >
                View all ({gaps.length}) →
              </Link>
            </div>

            {activeGaps.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-7 text-center">
                <p className="font-editorial text-lg font-semibold text-slate-900">
                  No open knowledge gaps right now
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Run a diagnostic session to stress-test your understanding of any study set.
                </p>
                <Link
                  href="/diagnostic"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99]"
                >
                  Run Diagnostic
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {activeGaps.map((gap) => (
                  <GapCard key={gap.id} gap={gap} compact />
                ))}
              </div>
            )}
          </section>

          <aside className="space-y-6 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial flex items-center gap-2 text-base font-semibold text-slate-900">
                  <FileText className="h-4 w-4 text-slate-500" />
                  Recent Study Sets
                </h2>
                <Link
                  href="/materials"
                  className="text-xs font-semibold text-slate-700 transition-colors hover:text-slate-900 hover:underline"
                >
                  Manage →
                </Link>
              </div>

              {documents.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No study materials uploaded yet.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-slate-100">
                  {documents.slice(0, 4).map((doc) => (
                    <li key={doc.id} className="py-3 first:pt-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {doc.title}
                          </p>
                          <p className="text-xs text-slate-500">
                            {doc.subject} · {doc.topic} · {doc.chunk_count} chunks
                          </p>
                        </div>
                        <Link
                          href={`/diagnostic?documentId=${encodeURIComponent(doc.id)}`}
                          className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-all duration-150 hover:bg-slate-100 active:scale-[0.98]"
                        >
                          Quiz
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="font-editorial text-base font-semibold text-slate-900">
                Recent Diagnostic Checks
              </h2>
              {attempts.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  Your graded diagnostic attempts will appear here.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {attempts.slice(0, 4).map((attempt) => (
                    <li
                      key={attempt.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-600">
                          {attempt.topic}
                        </span>
                        <span
                          className={`font-semibold ${
                            attempt.status === "mastered"
                              ? "text-emerald-700"
                              : attempt.status === "partial"
                              ? "text-amber-700"
                              : "text-rose-700"
                          }`}
                        >
                          {attempt.mastery_score}% ({attempt.status})
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-800">
                        {attempt.question}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
