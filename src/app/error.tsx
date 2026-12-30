"use client";

import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

export default function RouteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-7 text-center shadow-sm space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-500/25 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6 text-[#C81E1E] dark:text-red-400" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-serif font-extrabold text-xl text-gray-900 dark:text-white">
            Something went wrong
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
            We couldn&apos;t load this section right now. Please try again or return to the homepage.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#C81E1E] hover:bg-[#991B1B] text-white text-xs sm:text-sm font-bold transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Try Again
          </button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-900 dark:text-white text-xs sm:text-sm font-bold transition"
          >
            <Home className="w-4 h-4" />
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
