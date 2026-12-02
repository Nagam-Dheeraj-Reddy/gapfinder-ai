export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="h-14 border-b border-slate-200 bg-white/90" />
      <main className="mx-auto max-w-6xl animate-pulse space-y-8 px-4 py-8 sm:px-6">
        <div className="flex items-end justify-between">
          <div className="space-y-2">
            <div className="h-3 w-36 rounded bg-slate-200" />
            <div className="h-8 w-56 rounded-lg bg-slate-200" />
          </div>
          <div className="flex gap-2.5">
            <div className="h-9 w-32 rounded-lg bg-slate-200" />
            <div className="h-9 w-36 rounded-lg bg-slate-200" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <div className="h-44 rounded-xl border border-slate-200 bg-white" />
            <div className="h-44 rounded-xl border border-slate-200 bg-white" />
          </div>
          <div className="space-y-4 lg:col-span-5">
            <div className="h-56 rounded-xl border border-slate-200 bg-white" />
            <div className="h-48 rounded-xl border border-slate-200 bg-white" />
          </div>
        </div>
      </main>
    </div>
  );
}

