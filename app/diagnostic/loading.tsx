export default function DiagnosticLoading() {
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="h-14 border-b border-slate-200 bg-white/90" />
      <main className="mx-auto max-w-4xl animate-pulse space-y-6 px-4 py-8 sm:px-6">
        <div className="space-y-2">
          <div className="h-3 w-40 rounded bg-slate-200" />
          <div className="h-8 w-80 rounded-lg bg-slate-200" />
        </div>
        <div className="h-24 rounded-xl border border-slate-200 bg-white" />
        <div className="h-72 rounded-xl border border-slate-200 bg-white" />
      </main>
    </div>
  );
}

