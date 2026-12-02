import type { DiagnosticAttempt, KnowledgeGap } from "@/lib/db/types";
import { AlertTriangle, CheckCircle2, FileText, Target } from "lucide-react";

interface ScoreSummaryProps {
  attempts: DiagnosticAttempt[];
  gaps: KnowledgeGap[];
  documentCount: number;
}

export function ScoreSummary({
  attempts,
  gaps,
  documentCount,
}: ScoreSummaryProps) {
  const avgMastery =
    attempts.length > 0
      ? Math.round(
          attempts.reduce((sum, a) => sum + a.mastery_score, 0) / attempts.length
        )
      : null;

  const openGaps = gaps.filter((g) => g.status === "open").length;
  const resolvedGaps = gaps.filter((g) => g.status === "resolved").length;
  const masteredCount = attempts.filter((a) => a.status === "mastered").length;

  const readinessLabel =
    avgMastery === null
      ? "No diagnostics yet"
      : avgMastery >= 80
      ? "Exam Ready"
      : avgMastery >= 55
      ? "Developing Mastery"
      : "Review Needed";

  return (
    <section
      aria-label="Readiness summary"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Readiness Score
          </span>
          <Target className="h-4 w-4 text-slate-400" />
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-editorial text-3xl font-semibold text-slate-900">
            {avgMastery !== null ? `${avgMastery}%` : "—"}
          </span>
          <span className="text-xs font-medium text-slate-500">
            {readinessLabel}
          </span>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-slate-900 transition-all duration-500"
            style={{ width: `${avgMastery ?? 0}%` }}
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Active Open Gaps
          </span>
          <AlertTriangle className="h-4 w-4 text-rose-500" />
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-editorial text-3xl font-semibold text-slate-900">
            {openGaps}
          </span>
          <span className="text-xs text-slate-500">
            {gaps.filter((g) => g.status === "open" && g.severity === "high").length}{" "}
            high impact
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {resolvedGaps} gap{resolvedGaps === 1 ? "" : "s"} resolved
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Diagnostics Run
          </span>
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-editorial text-3xl font-semibold text-slate-900">
            {attempts.length}
          </span>
          <span className="text-xs text-slate-500">
            {masteredCount} mastered
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Evidence-grounded evaluations
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Indexed Study Sets
          </span>
          <FileText className="h-4 w-4 text-slate-400" />
        </div>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-editorial text-3xl font-semibold text-slate-900">
            {documentCount}
          </span>
          <span className="text-xs text-slate-500">documents</span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Chunked &amp; embedded in pgvector
        </p>
      </div>
    </section>
  );
}
