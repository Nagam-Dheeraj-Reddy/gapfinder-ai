"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  Sparkles,
} from "lucide-react";
import type { StudyDocument } from "@/lib/db/types";

interface MaterialUploaderProps {
  onUploaded?: (doc: StudyDocument) => void;
}

const QUICK_SAMPLE = {
  title: "TCP Congestion Control & Flow Control",
  subject: "Computer Networks",
  topic: "TCP Congestion Control",
  content: `TCP separates flow control from congestion control. Flow control protects the receiver's buffer from overflowing using the advertised receive window (rwnd) carried in every TCP header. Congestion control protects the network's routers and intermediate links from overload using the sender-side congestion window (cwnd). The effective sending window is min(cwnd, rwnd).

During Slow Start, cwnd begins at a small initial value (typically 10 MSS) and increases by 1 MSS for each ACK received, resulting in exponential growth per round-trip time (RTT). Slow Start continues until cwnd reaches the slow-start threshold (ssthresh) or a packet loss event occurs.

Once cwnd exceeds ssthresh, TCP enters Congestion Avoidance (AIMD — Additive Increase, Multiplicative Decrease). Here cwnd grows linearly by roughly 1 MSS per RTT. When a loss is detected via 3 duplicate ACKs (Fast Retransmit), TCP Reno sets ssthresh = cwnd / 2 and reduces cwnd to ssthresh (Fast Recovery), avoiding a full reset to 1 MSS because duplicate ACKs prove subsequent packets are still reaching the receiver.

In contrast, a Retransmission Timeout (RTO) indicates severe network congestion where no packets are getting through. On an RTO, TCP sets ssthresh = cwnd / 2, resets cwnd all the way back to 1 MSS, and restarts Slow Start.`,
};

export function MaterialUploader({ onUploaded }: MaterialUploaderProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const estimatedChunks =
    content.trim().length > 0
      ? Math.max(1, Math.ceil(content.trim().length / 1024))
      : 0;

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (file.size > 200_000) {
      setError("Please upload a plain-text or markdown file under 200 KB.");
      return;
    }

    const text = await file.text();
    setContent(text);
    if (!title) {
      setTitle(file.name.replace(/\.(txt|md|markdown)$/i, ""));
    }
  }

  function handleFillSample() {
    setTitle(QUICK_SAMPLE.title);
    setSubject(QUICK_SAMPLE.subject);
    setTopic(QUICK_SAMPLE.topic);
    setContent(QUICK_SAMPLE.content);
    setError(null);
    setSuccess(null);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const res = await fetch("/api/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, subject, topic, content }),
      });

      const data = (await res.json()) as {
        document?: StudyDocument;
        chunkCount?: number;
        error?: string;
      };

      if (!res.ok || !data.document) {
        throw new Error(data.error || "Failed indexing study material.");
      }

      setSuccess(
        `Indexed "${data.document.title}" into ${data.chunkCount ?? data.document.chunk_count} overlapping vector chunks.`
      );
      setTitle("");
      setSubject("");
      setTopic("");
      setContent("");
      onUploaded?.(data.document);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not ingest study notes."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-editorial text-lg font-semibold text-slate-900">
            Ingest &amp; Index Study Notes
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Notes are normalized, split into overlapping semantic chunks, embedded, and stored in pgvector.
          </p>
        </div>

        <button
          type="button"
          onClick={handleFillSample}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-all duration-150 hover:bg-slate-100 active:scale-[0.99] disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5 text-slate-600" />
          Load Sample Note
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="note-title"
            className="block text-[11px] font-semibold tracking-wide text-slate-600 uppercase"
          >
            Document Title
          </label>
          <input
            id="note-title"
            type="text"
            required
            disabled={loading}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Week 4 Lecture Notes"
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-slate-900 focus:bg-white disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="note-subject"
            className="block text-[11px] font-semibold tracking-wide text-slate-600 uppercase"
          >
            Subject
          </label>
          <input
            id="note-subject"
            type="text"
            required
            disabled={loading}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g., Computer Networks"
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-slate-900 focus:bg-white disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="note-topic"
            className="block text-[11px] font-semibold tracking-wide text-slate-600 uppercase"
          >
            Topic Tag
          </label>
          <input
            id="note-topic"
            type="text"
            required
            disabled={loading}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g., TCP Congestion Control"
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-slate-900 focus:bg-white disabled:opacity-60"
          />
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between">
          <label
            htmlFor="note-content"
            className="block text-[11px] font-semibold tracking-wide text-slate-600 uppercase"
          >
            Study Notes / Textbook Extract
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 transition-colors hover:text-slate-900">
            <FileUp className="h-3.5 w-3.5" />
            Upload .txt / .md
            <input
              type="file"
              accept=".txt,.md,.markdown,text/plain,text/markdown"
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>
        </div>
        <textarea
          id="note-content"
          required
          rows={8}
          disabled={loading}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Paste lecture notes, textbook paragraphs, or exam review summaries (minimum 80 characters)..."
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-900 outline-none transition-colors focus:border-slate-900 focus:bg-white disabled:opacity-60"
        />
        <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
          <span>
            {content.length.toLocaleString()} characters · ~{estimatedChunks}{" "}
            semantic chunk{estimatedChunks === 1 ? "" : "s"}
          </span>
          <span>320-token window · 64-token overlap</span>
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Chunking &amp; Embedding...
            </>
          ) : (
            "Index Study Material"
          )}
        </button>
      </div>
    </form>
  );
}
