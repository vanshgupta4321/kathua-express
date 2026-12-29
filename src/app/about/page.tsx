"use client";

import { Copyright, FileCheck2, Mail, ShieldCheck } from "lucide-react";
import AppShell from "@/components/AppShell";
import { useLanguage } from "@/lib/preferences";
import { UI_COPY } from "@/lib/i18n";

export default function AboutPage() {
  const { lang } = useLanguage();
  const t = UI_COPY[lang].about;

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto space-y-5">
        <header className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-6 sm:p-7">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-red-400">
            {t.eyebrow}
          </span>
          <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-gray-900 dark:text-white mt-1">
            {t.title}
          </h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mt-2 leading-relaxed">
            {t.intro}
          </p>
        </header>

        <section className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-5 sm:p-6 space-y-2.5">
          <h2 className="font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            {t.verifyTitle}
          </h2>
          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            {t.verifyBody}
          </p>
        </section>

        <section className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-5 sm:p-6 space-y-2.5">
          <h2 className="font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
            <Copyright className="w-5 h-5 text-[#C81E1E] dark:text-red-400" />
            {t.copyrightTitle}
          </h2>
          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            {t.copyrightBody}
          </p>
        </section>

        <section className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-5 sm:p-6 space-y-3">
          <h2 className="font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
            <FileCheck2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            {t.grievanceTitle}
          </h2>
          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            {t.grievanceBody}
          </p>
          <a
            href="mailto:desk@kathuaexpress.in"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-xs font-bold text-gray-800 dark:text-gray-200 transition"
          >
            <Mail className="w-4 h-4 text-[#C81E1E] dark:text-red-400" />
            desk@kathuaexpress.in
          </a>
        </section>
      </div>
    </AppShell>
  );
}
