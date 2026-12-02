export default function GapsLoading() {
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="h-14 border-b border-slate-200 bg-white/90" />
      <main className="mx-auto max-w-5xl animate-pulse space-y-6 px-4 py-8 sm:px-6">
        <div className="space-y-2">
          <div className="h-3 w-36 rounded bg-slate-200" />
          <div className="h-8 w-64 rounded-lg bg-slate-200" />
        </div>
        <div className="h-20 rounded-xl border border-slate-200 bg-white" />
        <div className="space-y-4">
          <div className="h-44 rounded-xl border border-slate-200 bg-white" />
          <div className="h-44 rounded-xl border border-slate-200 bg-white" />
        </div>
      </main>
    </div>
  );
}

