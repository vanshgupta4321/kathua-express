"use client";

import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import AppShell from "@/components/AppShell";
import { useLanguage } from "@/lib/preferences";

export default function NotFound() {
  const { lang } = useLanguage();

  return (
    <AppShell>
      <div className="max-w-lg mx-auto my-12 bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-8 sm:p-10 text-center space-y-4 shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-red-500/15 text-[#C81E1E] dark:text-red-400 flex items-center justify-center mx-auto">
          <Compass className="w-6 h-6" />
        </div>
        <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-gray-900 dark:text-white">
          {lang === "hi" ? "पृष्ठ उपलब्ध नहीं है" : "Page Not Found"}
        </h1>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          {lang === "hi"
            ? "आप जिस पृष्ठ की तलाश कर रहे हैं वह उपलब्ध नहीं है या स्थानांतरित हो चुका है।"
            : "The page you are looking for does not exist or has been moved."}
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C81E1E] hover:bg-[#991B1B] text-white text-sm font-bold transition"
        >
          <ArrowLeft className="w-4 h-4" />
          {lang === "hi" ? "मुख्य पृष्ठ पर लौटें" : "Back to Home"}
        </Link>
      </div>
    </AppShell>
  );
}
