"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Bookmark, Clock, MapPin, ShieldCheck } from "lucide-react";
import AppShell from "@/components/AppShell";
import LiveStoryReaderModal from "@/components/LiveStoryReaderModal";
import type { LiveFeedArticle } from "@/lib/live-feeds";
import { useLanguage, useSavedStories } from "@/lib/preferences";
import { CATEGORY_LABELS, TEHSIL_LABELS, UI_COPY } from "@/lib/i18n";

export default function SavedPage() {
  const { lang } = useLanguage();
  const t = UI_COPY[lang];
  const { savedStories, toggleSaveStory } = useSavedStories();
  const [activeStory, setActiveStory] = useState<LiveFeedArticle | null>(null);

  return (
    <AppShell>
      <div className="space-y-5">
        <header className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-5 sm:p-7">
          <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-gray-900 dark:text-white flex items-center gap-2.5">
            <Bookmark className="w-6 h-6 text-[#C81E1E] dark:text-red-400" />
            {t.saved.title}
          </h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            {t.saved.subtitle}
          </p>
        </header>

        {savedStories.length === 0 ? (
          <div className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-10 text-center space-y-3">
            <p className="font-serif font-bold text-lg text-gray-900 dark:text-white">
              {t.saved.emptyTitle}
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {t.saved.emptySub}
            </p>
            <Link
              href="/"
              className="inline-block px-5 py-2.5 rounded-full bg-[#C81E1E] hover:bg-[#991B1B] text-white text-sm font-bold transition"
            >
              {t.saved.browseBtn}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {savedStories.map((item) => (
              <article
                key={item.id}
                className="group bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] overflow-hidden shadow-2xs hover:shadow-lg transition-all flex flex-col"
              >
                {item.image ? (
                  <button
                    type="button"
                    onClick={() => setActiveStory(item)}
                    className="relative block aspect-[16/10] w-full overflow-hidden bg-gray-900 text-left cursor-pointer"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image}
                      alt={item.imageAlt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </button>
                ) : (
                  <div className="h-1 w-full bg-gradient-to-r from-[#C81E1E] via-amber-500 to-emerald-500 opacity-80" />
                )}

                <div className="p-4 sm:p-5 flex flex-col justify-between flex-1">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2">
                      <span className="inline-flex items-center gap-1 text-[#C81E1E] dark:text-red-400 font-bold">
                        <MapPin className="w-3 h-3" />
                        {TEHSIL_LABELS[lang][item.tehsil]} ·{" "}
                        {CATEGORY_LABELS[lang][item.category]}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <Clock className="w-3 h-3" />
                        {item.publishedAt}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveStory(item)}
                      className="text-left cursor-pointer"
                    >
                      <h2 className="font-serif font-bold text-base sm:text-lg text-gray-900 dark:text-white group-hover:text-[#C81E1E] dark:group-hover:text-red-400 transition leading-snug line-clamp-3">
                        {item.title}
                      </h2>
                    </button>
                  </div>

                  <div className="mt-4 pt-3 border-t border-gray-100 dark:border-white/5 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold truncate">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.source}</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleSaveStory(item)}
                        aria-label="Remove bookmark"
                        className="p-2 rounded-xl bg-[#C81E1E]/10 text-[#C81E1E] dark:text-red-400 cursor-pointer"
                      >
                        <Bookmark className="w-3.5 h-3.5 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveStory(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gray-900 dark:bg-white/10 hover:bg-[#C81E1E] text-white text-xs font-bold transition cursor-pointer"
                      >
                        {t.home.read}
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <LiveStoryReaderModal
        article={activeStory}
        onClose={() => setActiveStory(null)}
      />
    </AppShell>
  );
}
