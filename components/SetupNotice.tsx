import { AlertTriangle, Terminal } from "lucide-react";

interface SetupNoticeProps {
  missingVars: string[];
}

export function SetupNotice({ missingVars }: SetupNoticeProps) {
  return (
    <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-7 shadow-xs">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <div>
          <p className="text-[11px] font-semibold tracking-wider text-amber-700 uppercase">
            Environment Setup Required
          </p>
          <h1 className="font-editorial mt-1 text-2xl font-semibold text-slate-900">
            Configure Supabase &amp; AI Keys in{" "}
            <code className="text-lg">.env.local</code>
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            GapFinder AI stores your study notes, <code>pgvector</code> embeddings, and auth sessions in your Supabase project. Create a <code>.env.local</code> file in the project root before signing in.
          </p>
        </div>
      </div>

      {missingVars.length > 0 && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Missing Environment Variables
          </p>
          <ul className="mt-2 space-y-1.5">
            {missingVars.map((name) => (
              <li
                key={name}
                className="font-mono text-xs font-medium text-rose-700"
              >
                • {name}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-5 space-y-3 text-sm text-slate-700">
        <div className="flex items-start gap-2.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
            1
          </span>
          <p>
            Run <code>supabase/schema.sql</code> inside your Supabase Dashboard{" "}
            <strong>SQL Editor</strong> to create the tables, RLS policies, and{" "}
            <code>match_document_chunks</code> function.
          </p>
        </div>

        <div className="flex items-start gap-2.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
            2
          </span>
          <div className="flex-1">
            <p>
              Copy <code>.env.example</code> to <code>.env.local</code> and add your Supabase &amp; AI keys:
            </p>
            <div className="mt-2 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800">
              <Terminal className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span>Copy-Item .env.example .env.local</span>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2.5">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
            3
          </span>
          <p>
            Restart <code>npm run dev</code> and refresh this page to sign in or click{" "}
            <strong>Demo Student Sign-In</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}
