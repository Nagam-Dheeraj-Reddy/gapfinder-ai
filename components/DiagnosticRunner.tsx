"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { AnswerEvaluationOutput } from "@/lib/ai/schemas";
import type {
  GeneratedDiagnosticQuestion,
  KnowledgeGap,
  RetrievedChunk,
  StudyDocument,
} from "@/lib/db/types";

interface DiagnosticRunnerProps {
  documents: StudyDocument[];
  initialDocumentId?: string | null;
}

interface EvaluationResultState {
  evaluation: AnswerEvaluationOutput;
  createdGaps: KnowledgeGap[];
  retrievedChunks: RetrievedChunk[];
}

export function DiagnosticRunner({
  documents,
  initialDocumentId,
}: DiagnosticRunnerProps) {
  const [selectedDocId, setSelectedDocId] = useState<string>(
    initialDocumentId || documents[0]?.id || ""
  );
  const [focusPrompt, setFocusPrompt] = useState("");
  const [previousQuestions, setPreviousQuestions] = useState<string[]>([]);

  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeQuestion, setActiveQuestion] =
    useState<GeneratedDiagnosticQuestion | null>(null);
  const [activeTopic, setActiveTopic] = useState<string>("");
  const [activeDocId, setActiveDocId] = useState<string | null>(null);

  const [showHint, setShowHint] = useState(false);
  const [showQuestionSources, setShowQuestionSources] = useState(false);
  const [studentAnswer, setStudentAnswer] = useState("");
  const [result, setResult] = useState<EvaluationResultState | null>(null);

  const [followUpAnswer, setFollowUpAnswer] = useState("");
  const [followUpResult, setFollowUpResult] =
    useState<EvaluationResultState | null>(null);
  const [evaluatingFollowUp, setEvaluatingFollowUp] = useState(false);

  const selectedDoc = documents.find((d) => d.id === selectedDocId);

  async function handleGenerateQuestion(overrideFocus?: string) {
    if (generating || evaluating) return;
    setError(null);
    setResult(null);
    setFollowUpResult(null);
    setFollowUpAnswer("");
    setStudentAnswer("");
    setShowHint(false);
    setShowQuestionSources(false);
    setGenerating(true);

    try {
      const res = await fetch("/api/diagnostic/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: selectedDocId || null,
          topic: selectedDoc?.topic,
          focusPrompt: (overrideFocus ?? focusPrompt).trim() || undefined,
          previousQuestions,
        }),
      });

      const data = (await res.json()) as {
        topic?: string;
        documentId?: string | null;
        question?: GeneratedDiagnosticQuestion;
        error?: string;
      };

      if (!res.ok || !data.question) {
        throw new Error(
          data.error || "Could not generate a diagnostic question."
        );
      }

      setActiveQuestion(data.question);
      setActiveTopic(data.topic || selectedDoc?.topic || "Study Concepts");
      setActiveDocId(data.documentId ?? (selectedDocId || null));
      setPreviousQuestions((prev) => [...prev.slice(-6), data.question!.question]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unexpected error generating diagnostic question."
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmitAnswer(e?: React.FormEvent) {
    e?.preventDefault();
    if (!activeQuestion || evaluating || generating) return;

    setError(null);
    setEvaluating(true);

    try {
      const res = await fetch("/api/diagnostic/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: activeDocId,
          topic: activeTopic,
          question: activeQuestion.question,
          questionType: activeQuestion.questionType,
          rubricPoints: activeQuestion.rubricPoints,
          studentAnswer,
        }),
      });

      const data = (await res.json()) as {
        evaluation?: AnswerEvaluationOutput;
        createdGaps?: KnowledgeGap[];
        retrievedChunks?: RetrievedChunk[];
        error?: string;
      };

      if (!res.ok || !data.evaluation) {
        throw new Error(
          data.error || "Could not evaluate your diagnostic answer."
        );
      }

      setResult({
        evaluation: data.evaluation,
        createdGaps: data.createdGaps ?? [],
        retrievedChunks: data.retrievedChunks ?? [],
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unexpected error evaluating your answer."
      );
    } finally {
      setEvaluating(false);
    }
  }

  async function handleSubmitFollowUp(e: React.FormEvent) {
    e.preventDefault();
    if (
      !result?.evaluation.followUpQuestion ||
      !followUpAnswer.trim() ||
      evaluatingFollowUp
    ) {
      return;
    }

    setError(null);
    setEvaluatingFollowUp(true);

    try {
      const res = await fetch("/api/diagnostic/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: activeDocId,
          topic: activeTopic,
          question: result.evaluation.followUpQuestion,
          questionType: "conceptual",
          rubricPoints: result.evaluation.studyFocus,
          studentAnswer: followUpAnswer,
        }),
      });

      const data = (await res.json()) as {
        evaluation?: AnswerEvaluationOutput;
        createdGaps?: KnowledgeGap[];
        retrievedChunks?: RetrievedChunk[];
        error?: string;
      };

      if (!res.ok || !data.evaluation) {
        throw new Error(data.error || "Could not evaluate follow-up answer.");
      }

      setFollowUpResult({
        evaluation: data.evaluation,
        createdGaps: data.createdGaps ?? [],
        retrievedChunks: data.retrievedChunks ?? [],
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Follow-up evaluation failed."
      );
    } finally {
      setEvaluatingFollowUp(false);
    }
  }

  if (documents.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <h2 className="font-editorial text-xl font-semibold text-slate-900">
          No indexed study materials yet
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          Upload or paste study notes first so GapFinder AI can ground diagnostic questions in your exact course material.
        </p>
        <Link
          href="/materials"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99]"
        >
          Add Study Material
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Configuration Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="grid gap-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <label
              htmlFor="study-material-select"
              className="block text-[11px] font-semibold tracking-wide text-slate-600 uppercase"
            >
              Study Material
            </label>
            <select
              id="study-material-select"
              value={selectedDocId}
              disabled={generating || evaluating}
              onChange={(e) => {
                setSelectedDocId(e.target.value);
                setPreviousQuestions([]);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-slate-900 focus:bg-white disabled:opacity-60"
            >
              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.title} ({doc.topic})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="focus-prompt"
              className="block text-[11px] font-semibold tracking-wide text-slate-600 uppercase"
            >
              Optional Focus Concept
            </label>
            <input
              id="focus-prompt"
              type="text"
              disabled={generating || evaluating}
              value={focusPrompt}
              onChange={(e) => setFocusPrompt(e.target.value)}
              placeholder="e.g., TLB miss vs page fault, DNP..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none transition-colors focus:border-slate-900 focus:bg-white disabled:opacity-60"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="button"
              onClick={() => handleGenerateQuestion()}
              disabled={generating || evaluating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Retrieving &amp; Drafting...
                </>
              ) : activeQuestion ? (
                <>
                  <RefreshCw className="h-4 w-4" />
                  New Question
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Start Diagnostic
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {generating && (
        <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-6">
          <div className="h-4 w-36 rounded bg-slate-200" />
          <div className="mt-4 h-6 w-11/12 rounded bg-slate-200" />
          <div className="mt-2 h-6 w-8/12 rounded bg-slate-200" />
          <div className="mt-6 h-28 w-full rounded-xl bg-slate-100" />
        </div>
      )}

      {!generating && activeQuestion && (
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 uppercase">
                {activeQuestion.questionType.replace("_", " ")}
              </span>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600">
                Concept: {activeQuestion.targetConcept}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowHint((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {showHint ? "Hide Hint" : "Need a Hint?"}
            </button>
          </div>

          <h2 className="font-editorial mt-4 text-xl leading-snug font-semibold text-slate-900">
            {activeQuestion.question}
          </h2>

          {showHint && (
            <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-amber-900">
              <strong>Hint:</strong> {activeQuestion.hint}
            </div>
          )}

          <div className="mt-3">
            <button
              type="button"
              onClick={() => setShowQuestionSources((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
            >
              <BookMarked className="h-3.5 w-3.5" />
              Grounded in {activeQuestion.sourceChunks.length} retrieved chunk
              {activeQuestion.sourceChunks.length === 1 ? "" : "s"}
              {showQuestionSources ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {showQuestionSources && (
              <div className="mt-2 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                {activeQuestion.sourceChunks.map((chunk) => (
                  <div key={chunk.id} className="text-xs text-slate-600">
                    <span className="font-mono font-semibold text-slate-800">
                      Chunk #{chunk.chunk_index} (
                      {Math.round(chunk.similarity * 100)}% match):
                    </span>{" "}
                    {chunk.content}
                  </div>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmitAnswer} className="mt-5">
            <label
              htmlFor="student-answer"
              className="block text-[11px] font-semibold tracking-wide text-slate-600 uppercase"
            >
              Explain in your own words (no peeking at notes)
            </label>
            <textarea
              id="student-answer"
              rows={5}
              required
              disabled={evaluating}
              value={studentAnswer}
              onChange={(e) => setStudentAnswer(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleSubmitAnswer();
                }
              }}
              placeholder="Walk through the mechanism step by step—what causes what, and under what conditions..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm leading-relaxed text-slate-900 outline-none transition-colors focus:border-slate-900 focus:bg-white disabled:opacity-60"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-400">
                Tip: Press Ctrl+Enter (or Cmd+Enter) to submit
              </span>
              <button
                type="submit"
                disabled={evaluating || studentAnswer.trim().length < 10}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {evaluating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Retrieving &amp; Grading...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Evaluate My Explanation
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      {evaluating && (
        <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <div className="h-5 w-44 rounded bg-slate-200" />
            <div className="h-8 w-20 rounded-full bg-slate-200" />
          </div>
          <div className="mt-4 h-4 w-full rounded bg-slate-200" />
          <div className="mt-2 h-4 w-9/12 rounded bg-slate-200" />
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="h-28 rounded-xl bg-slate-100" />
            <div className="h-28 rounded-xl bg-slate-100" />
          </div>
        </div>
      )}

      {!evaluating && result && (
        <section
          aria-label="Gap breakdown"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                RAG Evaluation &amp; Gap Breakdown
              </span>
              <h3 className="font-editorial mt-1 text-xl font-semibold text-slate-900">
                {result.evaluation.status === "mastered"
                  ? "Concept Mastered"
                  : result.evaluation.status === "partial"
                  ? "Partial Understanding — Gap Detected"
                  : "Knowledge Gap Identified"}
              </h3>
            </div>

            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-xs text-slate-500">Mastery Score</div>
                <div className="font-editorial text-2xl font-semibold text-slate-900">
                  {result.evaluation.masteryScore}/100
                </div>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${
                  result.evaluation.status === "mastered"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : result.evaluation.status === "partial"
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {result.evaluation.status}
              </span>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-700">
            {result.evaluation.feedbackSummary}
          </p>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-900 uppercase">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                What You Got Right
              </h4>
              {result.evaluation.correctPoints.length > 0 ? (
                <ul className="mt-2.5 space-y-1.5 text-sm text-slate-800">
                  {result.evaluation.correctPoints.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No rubric points were fully satisfied yet.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-rose-900 uppercase">
                <XCircle className="h-4 w-4 text-rose-700" />
                What Was Missed or Misunderstood
              </h4>
              {result.evaluation.missedPoints.length > 0 ? (
                <ul className="mt-2.5 space-y-1.5 text-sm text-slate-800">
                  {result.evaluation.missedPoints.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-600" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No major omissions detected.
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-600 uppercase">
              <BookMarked className="h-4 w-4 text-slate-600" />
              Source Evidence Used to Judge Your Answer
            </h4>
            <div className="mt-3 space-y-2.5">
              {result.evaluation.sourceEvidence.map((ev, idx) => (
                <div
                  key={`${ev.chunkId}-${idx}`}
                  className="rounded-lg border border-slate-200 bg-white p-3"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-800">
                      Chunk #{ev.chunkIndex}
                    </span>
                    {ev.title && <span>{ev.title}</span>}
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

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/50 p-5">
            <h4 className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
              Fix This Gap — Targeted Closure
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-slate-800">
              {result.evaluation.remediationExplanation}
            </p>

            {result.evaluation.studyFocus.length > 0 && (
              <div className="mt-3">
                <p className="text-xs font-semibold text-slate-700">
                  Prioritized Study Focus:
                </p>
                <ul className="mt-1.5 space-y-1">
                  {result.evaluation.studyFocus.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-600"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Quick Follow-Up Check
              </p>
              <p className="mt-1 text-sm font-medium text-slate-900">
                {result.evaluation.followUpQuestion}
              </p>
              <form onSubmit={handleSubmitFollowUp} className="mt-3 space-y-2.5">
                <textarea
                  rows={2}
                  disabled={evaluatingFollowUp}
                  value={followUpAnswer}
                  onChange={(e) => setFollowUpAnswer(e.target.value)}
                  placeholder="Write a 1-2 sentence check answer to verify this gap is closed..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-sm text-slate-900 outline-none transition-colors focus:border-slate-900 focus:bg-white disabled:opacity-60"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={
                      evaluatingFollowUp || followUpAnswer.trim().length < 10
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
                  >
                    {evaluatingFollowUp ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Checking...
                      </>
                    ) : (
                      "Verify Gap Closure"
                    )}
                  </button>
                </div>
              </form>

              {followUpResult && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-900">
                      Follow-Up Score: {followUpResult.evaluation.masteryScore}
                      /100
                    </span>
                    <span className="capitalize text-slate-700">
                      {followUpResult.evaluation.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {followUpResult.evaluation.feedbackSummary}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/gaps"
              className="text-xs font-semibold text-slate-700 transition-colors hover:text-slate-900 hover:underline"
            >
              View{" "}
              {result.createdGaps.length > 0
                ? `${result.createdGaps.length} saved gap(s) in `
                : ""}
              Knowledge Gap Tracker →
            </Link>

            <button
              type="button"
              onClick={() => handleGenerateQuestion()}
              disabled={generating}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60"
            >
              Next Diagnostic Question
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
