import Link from "next/link";
import { BookOpen } from "lucide-react";
import { AuthForm } from "@/components/AuthForm";
import { SetupNotice } from "@/components/SetupNotice";
import { getMissingEnvSummary, isSupabaseConfigured } from "@/lib/db/config";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirectTo?: string; error?: string }>;
}) {
  const params = await searchParams;
  const redirectTo =
    params.redirectTo && params.redirectTo.startsWith("/")
      ? params.redirectTo
      : "/dashboard";
  const supabaseReady = isSupabaseConfigured();
  const missingVars = supabaseReady ? [] : getMissingEnvSummary();

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-slate-900 transition-opacity hover:opacity-80"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <BookOpen className="h-4 w-4" />
            </span>
            <span className="font-editorial text-lg font-semibold tracking-tight">
              GapFinder <span className="text-blue-600">AI</span>
            </span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-12">
        {supabaseReady ? (
          <AuthForm
            redirectTo={redirectTo}
            initialError={params.error ?? null}
          />
        ) : (
          <SetupNotice missingVars={missingVars} />
        )}
      </main>
    </div>
  );
}
