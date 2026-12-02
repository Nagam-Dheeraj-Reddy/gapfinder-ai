export default function MaterialsLoading() {
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="h-14 border-b border-slate-200 bg-white/90" />
      <main className="mx-auto max-w-6xl animate-pulse space-y-6 px-4 py-8 sm:px-6">
        <div className="space-y-2">
          <div className="h-3 w-32 rounded bg-slate-200" />
          <div className="h-8 w-72 rounded-lg bg-slate-200" />
        </div>
        <div className="h-80 rounded-xl border border-slate-200 bg-white" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-44 rounded-xl border border-slate-200 bg-white" />
          <div className="h-44 rounded-xl border border-slate-200 bg-white" />
        </div>
      </main>
    </div>
  );
}

