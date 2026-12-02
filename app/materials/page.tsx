import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { isSupabaseConfigured } from "@/lib/db/config";
import type { StudyDocument } from "@/lib/db/types";
import { Navbar } from "@/components/Navbar";
import { MaterialsManager } from "@/components/MaterialsManager";

export const dynamic = "force-dynamic";

export default async function MaterialsPage() {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/materials");
  }

  const { data } = await supabase
    .from("study_documents")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const documents = (data ?? []) as StudyDocument[];

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar userEmail={user.email} />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            RAG Knowledge Base
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-semibold text-slate-900">
            Study Materials &amp; Vector Indexing
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Add lecture notes or textbook extracts. Every document is chunked with overlap and embedded into Supabase pgvector.
          </p>
        </div>

        <MaterialsManager initialDocuments={documents} />
      </main>
    </div>
  );
}
