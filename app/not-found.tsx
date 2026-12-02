import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
        <BookOpen className="h-5 w-5" />
      </span>
      <h1 className="font-editorial mt-4 text-2xl font-semibold text-slate-900">
        Page not found
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        The study page you requested does not exist or may have moved.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-slate-800 active:scale-[0.99]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to GapFinder AI
      </Link>
    </div>
  );
}
