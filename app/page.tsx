import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Database,
  Layers,
  SearchCheck,
  Target,
} from "lucide-react";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { isSupabaseConfigured } from "@/lib/db/config";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let isSignedIn = false;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      isSignedIn = Boolean(user);
    } catch {
      isSignedIn = false;
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <BookOpen className="h-4 w-4" />
            </span>
            <span className="font-editorial text-lg font-semibold tracking-tight">
              GapFinder <span className="text-blue-600">AI</span>
            </span>
          </div>

          <div className="flex items-center gap-3">
            {isSignedIn ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99]"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
                >
                  Sign In
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99]"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
        <section className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-semibold tracking-wider text-slate-600 uppercase">
            RAG-Powered Diagnostic Study Workspace
          </span>
          <h1 className="font-editorial mt-5 text-4xl leading-tight font-semibold text-slate-900 sm:text-5xl">
            Stop mistaking familiarity for mastery.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Re-reading notes creates an illusion of competence. GapFinder AI indexes your course material in{" "}
            <code className="rounded bg-white px-1.5 py-0.5 text-sm ring-1 ring-slate-200">
              pgvector
            </code>
            , asks retrieval-grounded &ldquo;explain-why&rdquo; questions, and cites exact source chunks to pinpoint what you missed.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={isSignedIn ? "/diagnostic" : "/login"}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99]"
            >
              {isSignedIn ? "Launch Diagnostic Session" : "Sign In or Try Demo"}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={isSignedIn ? "/dashboard" : "/login"}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-medium text-slate-800 transition-all duration-150 hover:bg-slate-50 active:scale-[0.99]"
            >
              View Readiness Dashboard
            </Link>
          </div>
        </section>

        <section className="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Database className="h-4 w-4" />
            </div>
            <h2 className="font-editorial mt-4 text-base font-semibold text-slate-900">
              1. Semantic Ingestion
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Notes are normalized and split into overlapping 320-token chunks with character offsets, then embedded into Supabase{" "}
              <code className="text-xs">pgvector</code>.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Target className="h-4 w-4" />
            </div>
            <h2 className="font-editorial mt-4 text-base font-semibold text-slate-900">
              2. Explain-Why Probes
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Vector search retrieves high-signal passages and generates structured conceptual questions + rubrics grounded strictly in your material.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <SearchCheck className="h-4 w-4" />
            </div>
            <h2 className="font-editorial mt-4 text-base font-semibold text-slate-900">
              3. Evidence-Cited Grading
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Your explanation is evaluated against retrieved ground-truth chunks—extracting omissions and misconceptions with verbatim citations.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Layers className="h-4 w-4" />
            </div>
            <h2 className="font-editorial mt-4 text-base font-semibold text-slate-900">
              4. Targeted Gap Closure
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Each detected gap gets a chunk-cited explanation, a quick verification check question, and status tracking from Open to Resolved.
            </p>
          </div>
        </section>

        <section className="mt-10 rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Built for Exam Readiness
              </p>
              <p className="text-sm text-slate-600">
                Every claim, rubric score, and gap citation is traceable back to an indexed chunk UUID in your notes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Vercel AI SDK + Zod Schemas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Supabase Auth + RLS + pgvector
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
