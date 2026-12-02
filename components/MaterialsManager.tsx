"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { StudyDocument } from "@/lib/db/types";
import { MaterialUploader } from "@/components/MaterialUploader";

interface MaterialsManagerProps {
  initialDocuments: StudyDocument[];
}

export function MaterialsManager({ initialDocuments }: MaterialsManagerProps) {
  const router = useRouter();
  const [documents, setDocuments] = useState<StudyDocument[]>(initialDocuments);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [seedingSample, setSeedingSample] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  async function handleDelete(id: string) {
    if (deletingId) return;
    setError(null);
    setDeletingId(id);
    try {
      const res = await fetch(`/api/materials?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not delete study material.");
      }
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSeedCurrentUser() {
    if (seedingSample) return;
    setError(null);
    setSeedingSample(true);
    try {
      const res = await fetch("/api/seed-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "current_user" }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not load sample study sets.");
      }
      const listRes = await fetch("/api/materials");
      const listJson = (await listRes.json()) as { documents?: StudyDocument[] };
      if (listJson.documents) {
        setDocuments(listJson.documents);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sample load failed.");
    } finally {
      setSeedingSample(false);
    }
  }

  return (
    <div className="space-y-8">
      <MaterialUploader
        onUploaded={(newDoc) => setDocuments((prev) => [newDoc, ...prev])}
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-lg font-semibold text-slate-900">
              Indexed Study Library ({documents.length})
            </h2>
            <p className="text-sm text-slate-500">
              Inspect vector chunk counts and launch targeted diagnostics for any topic.
            </p>
          </div>

          {documents.length === 0 && (
            <button
              type="button"
              onClick={handleSeedCurrentUser}
              disabled={seedingSample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-all duration-150 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-50"
            >
              {seedingSample ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading Sample Sets...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-slate-600" />
                  Populate 2 Sample Study Sets
                </>
              )}
            </button>
          )}
        </div>

        {documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            No study notes indexed yet. Paste your first note above or load sample sets to begin.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {documents.map((doc) => {
              const isExpanded = expandedId === doc.id;
              return (
                <article
                  key={doc.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                          {doc.subject}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            doc.indexing_status === "indexed"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : doc.indexing_status === "pending"
                              ? "border-amber-200 bg-amber-50 text-amber-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {doc.indexing_status === "indexed" ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <Clock className="h-3 w-3" />
                          )}
                          {doc.indexing_status}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDelete(doc.id)}
                        disabled={deletingId === doc.id}
                        aria-label={`Delete ${doc.title}`}
                        className="rounded-lg p-1.5 text-slate-400 transition-all duration-150 hover:bg-rose-50 hover:text-rose-700 active:scale-[0.96] disabled:opacity-50"
                      >
                        {deletingId === doc.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    <h3 className="font-editorial mt-3 text-base font-semibold text-slate-900">
                      {doc.title}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-slate-500">
                      Topic: {doc.topic}
                    </p>

                    <div className="mt-3 flex items-center gap-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5" />
                        {doc.chunk_count} vector chunk
                        {doc.chunk_count === 1 ? "" : "s"}
                      </span>
                      <span>
                        {doc.raw_content.length.toLocaleString()} chars
                      </span>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed whitespace-pre-wrap text-slate-700">
                        {doc.raw_content}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isExpanded ? null : doc.id)
                      }
                      className="text-xs font-medium text-slate-600 transition-colors hover:text-slate-900"
                    >
                      {isExpanded ? "Hide Notes" : "Preview Notes"}
                    </button>

                    <Link
                      href={`/diagnostic?documentId=${encodeURIComponent(doc.id)}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99]"
                    >
                      Run Diagnostic
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
