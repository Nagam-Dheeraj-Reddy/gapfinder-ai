import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { isSupabaseConfigured } from "@/lib/db/config";
import type { StudyDocument } from "@/lib/db/types";
import { Navbar } from "@/components/Navbar";
import { DiagnosticRunner } from "@/components/DiagnosticRunner";

export const dynamic = "force-dynamic";

export default async function DiagnosticPage({
  searchParams,
}: {
  searchParams: Promise<{ documentId?: string }>;
}) {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/diagnostic");
  }

  const params = await searchParams;
  const { data } = await supabase
    .from("study_documents")
    .select("*")
    .eq("user_id", user.id)
    .eq("indexing_status", "indexed")
    .order("created_at", { ascending: false });

  const documents = (data ?? []) as StudyDocument[];

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar userEmail={user.email} />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Active Recall &amp; Gap Detection
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-semibold text-slate-900">
            Interactive Diagnostic &amp; Gap Finder
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Answer conceptual &ldquo;explain-why&rdquo; questions from memory. GapFinder evaluates your reasoning against retrieved chunks and exposes hidden gaps.
          </p>
        </div>

        <DiagnosticRunner
          documents={documents}
          initialDocumentId={params.documentId ?? null}
        />
      </main>
    </div>
  );
}
