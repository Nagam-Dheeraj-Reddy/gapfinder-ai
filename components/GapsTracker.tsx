"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Filter } from "lucide-react";
import type { GapSeverity, GapStatus, KnowledgeGap } from "@/lib/db/types";
import { GapCard } from "@/components/GapCard";

interface GapsTrackerProps {
  initialGaps: KnowledgeGap[];
}

const SEVERITY_RANK: Record<GapSeverity, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function GapsTracker({ initialGaps }: GapsTrackerProps) {
  const [gaps, setGaps] = useState<KnowledgeGap[]>(initialGaps);
  const [statusFilter, setStatusFilter] = useState<"all" | GapStatus>("all");
  const [topicFilter, setTopicFilter] = useState<string>("all");

  const topics = useMemo(() => {
    return Array.from(new Set(gaps.map((g) => g.topic))).sort();
  }, [gaps]);

  const filteredGaps = useMemo(() => {
    return gaps
      .filter((g) => (statusFilter === "all" ? true : g.status === statusFilter))
      .filter((g) => (topicFilter === "all" ? true : g.topic === topicFilter))
      .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
  }, [gaps, statusFilter, topicFilter]);

  const counts = useMemo(() => {
    return {
      all: gaps.length,
      open: gaps.filter((g) => g.status === "open").length,
      reviewed: gaps.filter((g) => g.status === "reviewed").length,
      resolved: gaps.filter((g) => g.status === "resolved").length,
    };
  }, [gaps]);

  const masteryProgress =
    gaps.length > 0 ? Math.round((counts.resolved / gaps.length) * 100) : 0;

  function handleStatusUpdated(updated: KnowledgeGap) {
    setGaps((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-[220px] flex-1">
            <div className="flex items-center justify-between text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
              <span>Gap Closure Progress</span>
              <span>
                {counts.resolved}/{gaps.length} resolved ({masteryProgress}%)
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${masteryProgress}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
              {(["all", "open", "reviewed", "resolved"] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-all duration-150 active:scale-[0.98] ${
                      statusFilter === tab
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {tab} ({counts[tab]})
                  </button>
                )
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Filter by topic"
                value={topicFilter}
                onChange={(e) => setTopicFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none focus:border-slate-900 focus:bg-white"
              >
                <option value="all">All Topics</option>
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {filteredGaps.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h3 className="font-editorial text-lg font-semibold text-slate-900">
            No knowledge gaps match this filter
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {gaps.length === 0
              ? "Run a diagnostic session to surface blind spots and track mastery."
              : "Try switching the status tab or topic filter above."}
          </p>
          <Link
            href="/diagnostic"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99]"
          >
            Start Diagnostic Session
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredGaps.map((gap) => (
            <GapCard
              key={gap.id}
              gap={gap}
              onStatusUpdated={handleStatusUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}
