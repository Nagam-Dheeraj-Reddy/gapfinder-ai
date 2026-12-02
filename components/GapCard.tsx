"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Sparkles,
} from "lucide-react";
import type { GapStatus, KnowledgeGap } from "@/lib/db/types";

interface GapCardProps {
  gap: KnowledgeGap;
  onStatusUpdated?: (updatedGap: KnowledgeGap) => void;
  compact?: boolean;
}

const SEVERITY_BADGE: Record<KnowledgeGap["severity"], string> = {
  high: "border-rose-200 bg-rose-50 text-rose-700",
  medium: "border-amber-200 bg-amber-50 text-amber-700",
  low: "border-slate-200 bg-slate-50 text-slate-600",
};

const MISCONCEPTION_LABEL: Record<KnowledgeGap["misconception_type"], string> = {
  omission: "Missing Mechanism",
  misconception: "Misconception",
  shallow_understanding: "Shallow Recall",
};

const STATUS_STYLE: Record<GapStatus, string> = {
  open: "border-rose-200 bg-white text-rose-700 shadow-2xs",
  reviewed: "border-amber-200 bg-white text-amber-700 shadow-2xs",
  resolved: "border-emerald-200 bg-white text-emerald-700 shadow-2xs",
};

export function GapCard({
  gap: initialGap,
  onStatusUpdated,
  compact = false,
}: GapCardProps) {
  const [gap, setGap] = useState<KnowledgeGap>(initialGap);
  const [showEvidence, setShowEvidence] = useState(!compact);
  const [updatingStatus, setUpdatingStatus] = useState<GapStatus | null>(null);
  const [streamingClosure, setStreamingClosure] = useState(false);
  const [streamedWalkthrough, setStreamedWalkthrough] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setGap(initialGap);
  }, [initialGap]);

  async function handleStatusChange(nextStatus: GapStatus) {
    if (nextStatus === gap.status || updatingStatus) return;

    const previousGap = gap;
    const optimisticGap: KnowledgeGap = { ...gap, status: nextStatus };

    setError(null);
    setUpdatingStatus(nextStatus);
    setGap(optimisticGap);
    onStatusUpdated?.(optimisticGap);

    try {
      const res = await fetch("/api/gaps", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: gap.id, status: nextStatus }),
      });
      const data = (await res.json()) as { gap?: KnowledgeGap; error?: string };
      if (!res.ok || !data.gap) {
        throw new Error(data.error || "Could not update gap status.");
      }
      setGap(data.gap);
      onStatusUpdated?.(data.gap);
    } catch (err) {
      setGap(previousGap);
      onStatusUpdated?.(previousGap);
      setError(err instanceof Error ? err.message : "Status update failed.");
    } finally {
      setUpdatingStatus(null);
    }
  }

  async function handleStreamWalkthrough() {
    if (streamingClosure) return;
    setError(null);
    setStreamingClosure(true);
    setStreamedWalkthrough("");

    try {
      const res = await fetch("/api/gaps/closure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gapId: gap.id, stream: true }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errData.error || "Could not stream gap walkthrough.");
      }

      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error("Streaming response unavailable.");
      }

      const decoder = new TextDecoder();
      let accumulated = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setStreamedWalkthrough(accumulated);
      }
      const tail = decoder.decode();
      if (tail) {
        accumulated += tail;
        setStreamedWalkthrough(accumulated);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed generating walkthrough."
      );
      setStreamedWalkthrough(null);
    } finally {
      setStreamingClosure(false);
    }
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${SEVERITY_BADGE[gap.severity]}`}
            >
              {gap.severity} impact
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              {MISCONCEPTION_LABEL[gap.misconception_type]}
            </span>
            <span className="text-xs font-medium text-slate-500">
              {gap.topic}
            </span>
          </div>
          <h3 className="font-editorial text-base font-semibold text-slate-900">
            {gap.concept}
          </h3>
        </div>

        {/* Optimistic Status Toggle */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
          {(["open", "reviewed", "resolved"] as GapStatus[]).map((statusOption) => {
            const active = gap.status === statusOption;
            const isSavingThis = updatingStatus === statusOption;
            return (
              <button
                key={statusOption}
                type="button"
                disabled={Boolean(updatingStatus)}
                onClick={() => handleStatusChange(statusOption)}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed ${
                  active
                    ? `${STATUS_STYLE[statusOption]} border`
                    : "border border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                {isSavingThis && <Loader2 className="h-3 w-3 animate-spin" />}
                {statusOption}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
        {gap.gap_description}
      </p>

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="mt-4 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowEvidence((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md py-1 text-xs font-medium text-slate-700 transition-colors hover:text-slate-900 active:scale-[0.99]"
          >
            <BookMarked className="h-3.5 w-3.5 text-slate-500" />
            {showEvidence
              ? "Hide Source Evidence & Fix"
              : "View Source Evidence & Fix"}
            {showEvidence ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleStreamWalkthrough}
            disabled={streamingClosure}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-all duration-150 hover:bg-slate-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {streamingClosure ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-600" />
                Streaming...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-slate-600" />
                AI Walkthrough
              </>
            )}
          </button>
        </div>

        {showEvidence && (
          <div className="mt-3 space-y-3">
            {gap.cited_excerpts && gap.cited_excerpts.length > 0 && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                  Retrieved Source Evidence
                </p>
                <div className="mt-2 space-y-2">
                  {gap.cited_excerpts.map((ev, idx) => (
                    <div
                      key={`${ev.chunkId}-${idx}`}
                      className="rounded-lg border border-slate-200 bg-white p-3"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-mono font-medium text-slate-700">
                          Chunk #{ev.chunkIndex}
                        </span>
                        {ev.topic && <span>{ev.topic}</span>}
                      </div>
                      <blockquote className="mt-1.5 border-l-2 border-slate-400 pl-3 text-xs leading-relaxed text-slate-700 italic">
                        &ldquo;{ev.excerpt}&rdquo;
                      </blockquote>
                      <p className="mt-1.5 text-xs text-slate-500">
                        {ev.relevanceNote}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(gap.remediation_explanation || gap.follow_up_question) && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
                <p className="text-[11px] font-semibold tracking-wide text-slate-700 uppercase">
                  Fix This Gap
                </p>
                {gap.remediation_explanation && (
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {gap.remediation_explanation}
                  </p>
                )}
                {gap.follow_up_question && (
                  <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3">
                    <span className="text-xs font-semibold text-slate-600">
                      Follow-Up Check Question:
                    </span>
                    <p className="mt-1 text-sm text-slate-900">
                      {gap.follow_up_question}
                    </p>
                  </div>
                )}
                {gap.study_focus && gap.study_focus.length > 0 && (
                  <ul className="mt-3 space-y-1">
                    {gap.study_focus.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs text-slate-600"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}

        {streamedWalkthrough !== null && (
          <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-semibold tracking-wide text-slate-600 uppercase">
              Live Grounded Walkthrough
            </p>
            <div className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
              {streamedWalkthrough || "Retrieving source chunks..."}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
