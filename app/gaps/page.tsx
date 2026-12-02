import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/db/supabase-server";
import { isSupabaseConfigured } from "@/lib/db/config";
import type { KnowledgeGap } from "@/lib/db/types";
import { Navbar } from "@/components/Navbar";
import { GapsTracker } from "@/components/GapsTracker";

export const dynamic = "force-dynamic";

export default async function GapsPage() {
  if (!isSupabaseConfigured()) {
    redirect("/login");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?redirectTo=/gaps");
  }

  const { data } = await supabase
    .from("knowledge_gaps")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const gaps = (data ?? []) as KnowledgeGap[];

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar userEmail={user.email} />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Gap-Closure Workflow
          </p>
          <h1 className="font-editorial mt-1 text-3xl font-semibold text-slate-900">
            Knowledge Gap Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect source evidence for every detected gap, stream targeted walkthroughs, and move items from Open to Resolved as you master them.
          </p>
        </div>

        <GapsTracker initialGaps={gaps} />
      </main>
    </div>
  );
}
