"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Flame,
  MapPin,
  Megaphone,
  Radio,
  RefreshCw,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  Zap,
} from "lucide-react";
import { CATEGORIES, TEHSILS, type Category } from "@/lib/kathua-data";
import {
  useLanguage,
  useOfficialPosts,
  usePreferredTehsil,
  useSavedStories,
} from "@/lib/preferences";
import { useLiveFeed } from "@/lib/use-live-feed";
import {
  usePublicIssues,
  usePublicPosts,
  usePublicSiteData,
  usePublicUtilities,
} from "@/lib/use-public-db";
import type { LiveFeedArticle } from "@/lib/live-feeds";
import LiveStoryReaderModal from "@/components/LiveStoryReaderModal";
import PodcastPromoCard from "@/components/PodcastPromoCard";
import { AudioWaveBars, LiveDot } from "@/components/EditorialMotion";
import { CATEGORY_LABELS, TEHSIL_LABELS, UI_COPY } from "@/lib/i18n";
import { getCanonicalArticleUrl } from "@/lib/posts";
import { speakArticleText, stopSpeaking } from "@/lib/speech";
import {
  getLocalizedContacts,
  getLocalizedFactChecks,
  getLocalizedIssues,
  getLocalizedIssueStatus,
  getLocalizedPowerAlerts,
  getLocalizedStatusBadge,
  getLocalizedUtilities,
  getLocalizedVerdict,
} from "@/lib/localized-data";

export default function HomeFeedClient() {
  const { preferredTehsil, setPreferredTehsil } = usePreferredTehsil();
  const { lang } = useLanguage();
  const { isStorySaved, toggleSaveStory } = useSavedStories();
  const t = UI_COPY[lang];
  const [selectedCategory, setSelectedCategory] = useState<Category>("All");
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [activeStory, setActiveStory] = useState<LiveFeedArticle | null>(null);
  const { data: liveData, loading: liveLoading, refresh: refreshLive } =
    useLiveFeed();
  const { posts: officialPosts } = useOfficialPosts();
  const dbPosts = usePublicPosts();
  const { dbConfigured: issuesConfigured, dbIssues } = usePublicIssues(lang);
  const liveUtilitiesBase = usePublicUtilities(
    getLocalizedUtilities(lang),
    lang
  );
  const {
    factChecks: localizedFactChecks,
    powerAlerts: localizedPowerAlerts,
  } = usePublicSiteData(lang, {
    factChecks: getLocalizedFactChecks(lang),
    powerAlerts: getLocalizedPowerAlerts(lang),
    contacts: getLocalizedContacts(lang),
  });

  const liveFeedList =
    lang === "hi"
      ? liveData?.articlesHi ?? []
      : liveData?.articlesEn ?? [];

  const mergedOfficialMap = new Map<string, LiveFeedArticle>();
  for (const p of dbPosts) {
    if (p.lang === lang) mergedOfficialMap.set(p.id, p);
  }
  for (const p of officialPosts) {
    if (!mergedOfficialMap.has(p.id)) mergedOfficialMap.set(p.id, p);
  }
  const allLiveArticles = [
    ...Array.from(mergedOfficialMap.values()),
    ...liveFeedList,
  ];

  const filteredLive = allLiveArticles.filter((item) => {
    if (preferredTehsil !== "All" && item.tehsil !== preferredTehsil) {
      return false;
    }
    if (selectedCategory !== "All" && item.category !== selectedCategory) {
      return false;
    }
    return true;
  });

  const leadArticle = filteredLive[0];
  const restArticles = filteredLive.slice(1);

  const liveUtilitiesWithWeather = liveUtilitiesBase.map((item) => {
    if (item.id === "weather" && liveData?.weather) {
      return {
        ...item,
        detail: `${liveData.weather.kathuaC}°C ${lang === "hi" ? "कठुआ" : "Kathua"} · ${liveData.weather.baniC}°C ${lang === "hi" ? "बनी" : "Bani"} · ${liveData.weather.condition}`,
        updatedAt: `Live ${liveData.weather.updatedAt}`,
      };
    }
    return item;
  });

  const baseLocalizedIssues = getLocalizedIssues(lang);
  const localizedIssues = issuesConfigured ? dbIssues : baseLocalizedIssues;

  const toggleListen = (article: LiveFeedArticle) => {
    if (speakingId === article.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(article.id);
    speakArticleText(`${article.title}. ${article.excerpt}`, lang, {
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  const syncedTime = liveData?.fetchedAt
    ? new Date(liveData.fetchedAt).toLocaleTimeString(
        lang === "hi" ? "hi-IN" : "en-IN",
        {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
          timeZone: "Asia/Kolkata",
        }
      )
    : null;

  return (
    <div className="space-y-5 sm:space-y-8 min-w-0">
      {/* 1. Mobile & Tablet Quick Swipe Live Visual Briefs */}
      <section aria-label="Live Visual Briefs" className="lg:hidden">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-extrabold uppercase tracking-wider text-gray-900 dark:text-gray-100 flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[#C81E1E] dark:text-red-400" />
            {t.home.visualBriefs}
          </span>
          <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
            {t.home.swipe}
          </span>
        </div>

        {liveLoading && allLiveArticles.length === 0 ? (
          <div className="flex gap-3 overflow-hidden">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="w-56 h-36 rounded-2xl bg-gray-200/70 dark:bg-white/5 animate-pulse shrink-0"
              />
            ))}
          </div>
        ) : (
          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
            {(allLiveArticles.some((s) => Boolean(s.image))
              ? allLiveArticles.filter((s) => Boolean(s.image)).slice(0, 6)
              : allLiveArticles.slice(0, 6)
            ).map((story) => (
              <button
                key={story.id}
                type="button"
                onClick={() => setActiveStory(story)}
                className={`relative w-60 h-36 rounded-2xl overflow-hidden shrink-0 snap-start shadow-sm group text-left cursor-pointer border transition ${
                  story.image
                    ? "bg-gray-900 border-transparent"
                    : "bg-gradient-to-br from-[#111827] via-[#1B2230] to-[#26161B] border-white/10 p-3.5 flex flex-col justify-between"
                }`}
              >
                {story.image ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={story.image}
                      alt={story.imageAlt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-xs text-[10px] font-semibold text-white border border-white/15">
                      <MapPin className="w-2.5 h-2.5 text-amber-300" />
                      {story.tehsil}
                    </span>
                    <p className="absolute bottom-2.5 inset-x-2.5 text-xs font-bold text-white leading-snug line-clamp-2">
                      {story.title}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-amber-300">
                        <MapPin className="w-2.5 h-2.5" />
                        {story.tehsil}
                      </span>
                      <span className="text-[10px] font-semibold text-gray-400">
                        {story.publishedAt}
                      </span>
                    </div>
                    <p className="text-xs font-serif font-bold text-white leading-snug line-clamp-3 group-hover:text-red-300 transition">
                      {story.title}
                    </p>
                  </>
                )}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Mobile & Tablet Featured Podcast Poster (Right below Visual Briefs, compact & uncropped) */}
      <div className="lg:hidden">
        <PodcastPromoCard />
      </div>

      {/* 2. Compact "Kathua Right Now" Live Utility Strip */}
      <section aria-label="Kathua Live Utility Snapshot">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-xs font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C81E1E] dark:text-red-400" />
            {t.home.rightNow}
          </h1>
          <Link
            href="/utility"
            className="text-xs font-bold text-[#C81E1E] dark:text-red-400 hover:underline inline-flex items-center gap-1"
          >
            {t.home.allUtilities} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3.5">
          {liveUtilitiesWithWeather.map((item) => {
            const accent =
              item.status === "Clear"
                ? {
                    badge:
                      "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/25",
                    dot: "bg-emerald-500",
                  }
                : item.status === "Caution"
                ? {
                    badge:
                      "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-500/25",
                    dot: "bg-amber-500",
                  }
                : {
                    badge:
                      "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-500/25",
                    dot: "bg-rose-500",
                  };

            return (
              <Link
                key={item.id}
                href="/utility"
                className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] p-3.5 hover:border-gray-300 dark:hover:border-gray-600 hover:shadow-sm transition flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 truncate">
                    {item.area}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${accent.badge}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${accent.dot}`} />
                    {getLocalizedStatusBadge(item.status, lang)}
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white mt-1.5 line-clamp-1">
                  {item.label}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">
                  {item.detail}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. "Meri Tehsil" + Live Language Switcher + Refresh Bar */}
      <section className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] p-3.5 sm:p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold uppercase tracking-wider">
              <LiveDot color="emerald" />
              {t.home.officialLiveFeed}
            </span>
            {syncedTime && (
              <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400">
                {syncedTime}
              </span>
            )}
            {preferredTehsil !== "All" && (
              <span className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-red-500/15 text-[#C81E1E] dark:text-red-300 text-[10px] font-bold">
                {t.home.areaPrefix} {TEHSIL_LABELS[lang][preferredTehsil]}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refreshLive}
              disabled={liveLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-white/5 hover:bg-gray-200/80 dark:hover:bg-white/10 text-xs font-bold text-gray-700 dark:text-gray-200 transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${liveLoading ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">
                {liveLoading ? t.home.syncing : t.home.refresh}
              </span>
            </button>
          </div>
        </div>

        {/* Horizontal Swipeable Tehsil Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {TEHSILS.map((tehsil) => {
            const active = preferredTehsil === tehsil;
            return (
              <button
                key={tehsil}
                type="button"
                onClick={() => setPreferredTehsil(tehsil)}
                className={`relative px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold whitespace-nowrap transition cursor-pointer shrink-0 ${
                  active
                    ? "text-white"
                    : "bg-gray-100/90 dark:bg-white/5 text-gray-700 dark:text-gray-300 hover:bg-gray-200/80 dark:hover:bg-white/10"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="tehsil-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    className="absolute inset-0 rounded-full bg-[#C81E1E] shadow-xs"
                  />
                )}
                <span className="relative z-10">
                  {TEHSIL_LABELS[lang][tehsil]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-gray-100 dark:border-white/5">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`relative px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 ${
                  active
                    ? "text-white dark:text-gray-900"
                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="category-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-gray-900 dark:bg-white shadow-2xs"
                  />
                )}
                <span className="relative z-10">{CATEGORY_LABELS[lang][cat]}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. 100% Live Magazine Editorial Grid + Right Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-stretch">
        {/* Live News Feed Column */}
        <div className="lg:col-span-8 space-y-6 min-w-0">
          {liveLoading && filteredLive.length === 0 ? (
            <div className="space-y-5">
              <div className="h-80 rounded-3xl bg-gray-200/70 dark:bg-white/5 animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-64 rounded-2xl bg-gray-200/70 dark:bg-white/5 animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : filteredLive.length === 0 ? (
            <div className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-10 text-center">
              <p className="font-serif font-bold text-lg text-gray-900 dark:text-white">
                {t.home.noStoriesTitle}
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {t.home.noStoriesSub}
              </p>
              <button
                type="button"
                onClick={() => {
                  setPreferredTehsil("All");
                  setSelectedCategory("All");
                }}
                className="mt-4 px-5 py-2.5 rounded-full bg-[#C81E1E] text-white text-sm font-bold cursor-pointer hover:bg-[#991B1B] transition"
              >
                {t.home.showAllBtn}
              </button>
            </div>
          ) : (
            <>
              {/* Lead Live Hero Story (Headline cleanly BELOW photo so zero text ever overlaps badges on mobile or desktop!) */}
              {leadArticle && (
                <motion.article
                  key={leadArticle.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.32, ease: "easeOut" }}
                  className="group bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] overflow-hidden shadow-xs hover:shadow-xl dark:hover:shadow-black/40 transition-all duration-300"
                >
                  {leadArticle.image ? (
                    <button
                      type="button"
                      onClick={() => setActiveStory(leadArticle)}
                      className="relative block aspect-[16/9] w-full overflow-hidden bg-gray-900 text-left cursor-pointer"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={leadArticle.image}
                        alt={leadArticle.imageAlt}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700 ease-out"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/25" />

                      <div className="absolute top-3 inset-x-3 sm:top-4 sm:inset-x-5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full bg-[#C81E1E] text-white text-[10px] sm:text-[11px] font-bold tracking-wide shadow-md shrink-0">
                          <LiveDot color="white" />
                          {t.home.topStory}
                        </span>
                        {leadArticle.isOfficialPress &&
                          leadArticle.image?.startsWith("http") && (
                            <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-emerald-300 text-[10px] font-extrabold border border-white/15 shrink-0">
                              {t.home.officialPhoto}
                            </span>
                          )}
                      </div>
                    </button>
                  ) : (
                    <div className="h-1.5 w-full bg-gradient-to-r from-[#C81E1E] via-amber-500 to-emerald-500" />
                  )}

                  <div className="p-4 sm:p-6 space-y-4">
                    {/* Clean Meta Row + Editorial Headline (Never Overlaps!) */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 dark:bg-red-500/15 text-[#C81E1E] dark:text-red-300 border border-rose-200/70 dark:border-red-500/25">
                          <MapPin className="w-3 h-3" />
                          {TEHSIL_LABELS[lang][leadArticle.tehsil]}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/25">
                          <ShieldCheck className="w-3 h-3" />
                          {leadArticle.source}
                        </span>
                        <span className="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400">
                          <Clock className="w-3 h-3" />
                          {leadArticle.publishedAt}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveStory(leadArticle)}
                        className="block text-left cursor-pointer"
                      >
                        <h2 className="font-serif font-extrabold text-xl sm:text-2xl lg:text-[1.75rem] leading-snug tracking-tight text-gray-900 dark:text-white group-hover:text-[#C81E1E] dark:group-hover:text-red-400 transition">
                          {leadArticle.title}
                        </h2>
                      </button>
                    </div>

                    {leadArticle.summaryBullets.length > 0 ? (
                      <div className="bg-[var(--bg-subtle)] rounded-2xl border border-gray-200/70 dark:border-white/5 p-3.5 sm:p-4">
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-red-400 flex items-center gap-1.5 mb-2">
                          <Sparkles className="w-3.5 h-3.5" />
                          {t.home.briefHeading}
                        </p>
                        <ul className="space-y-1.5">
                          {leadArticle.summaryBullets.slice(0, 3).map((b, i) => (
                            <li
                              key={i}
                              className="text-xs sm:text-sm text-gray-800 dark:text-gray-200 font-medium flex items-start gap-2 leading-relaxed"
                            >
                              <span className="w-4 h-4 rounded-full bg-[#C81E1E]/10 dark:bg-red-500/20 text-[#C81E1E] dark:text-red-300 text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                                {i + 1}
                              </span>
                              <span>{b}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <p className="text-sm sm:text-base text-gray-700 dark:text-gray-300 leading-relaxed">
                        {leadArticle.excerpt}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-white/5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleListen(leadArticle)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition cursor-pointer ${
                            speakingId === leadArticle.id
                              ? "bg-[#C81E1E] border-[#C81E1E] text-white"
                              : "bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/10"
                          }`}
                        >
                          {speakingId === leadArticle.id ? (
                            <>
                              <AudioWaveBars className="text-white" />
                              <Square className="w-3 h-3 fill-current" />
                              {t.home.stop}
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5 text-[#C81E1E] dark:text-red-400" />
                              {t.home.listen}
                            </>
                          )}
                        </button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.86 }}
                          onClick={() => toggleSaveStory(leadArticle)}
                          aria-label="Bookmark lead story"
                          className={`p-2 rounded-full border transition cursor-pointer ${
                            isStorySaved(leadArticle.id)
                              ? "bg-[#C81E1E]/10 border-[#C81E1E]/30 text-[#C81E1E] dark:bg-red-500/15 dark:text-red-400"
                              : "bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-200 hover:bg-gray-100"
                          }`}
                        >
                          <Bookmark
                            className={`w-3.5 h-3.5 ${
                              isStorySaved(leadArticle.id) ? "fill-current" : ""
                            }`}
                          />
                        </motion.button>
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(
                            `${leadArticle.title}\n\nRead on The Kathua Express: ${
                              leadArticle.slug
                                ? getCanonicalArticleUrl(leadArticle.slug)
                                : leadArticle.url && leadArticle.url !== "/"
                                ? leadArticle.url
                                : getCanonicalArticleUrl(null)
                            }`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 transition"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          {t.home.whatsapp}
                        </a>
                      </div>

                      {leadArticle.slug ? (
                        <Link
                          href={`/news/${leadArticle.slug}`}
                          className="inline-flex items-center gap-1.5 px-4.5 py-2.5 rounded-full bg-gray-900 dark:bg-white hover:bg-[#C81E1E] dark:hover:bg-red-500 text-white dark:text-gray-900 dark:hover:text-white text-xs sm:text-sm font-bold transition shadow-xs"
                        >
                          {t.home.readFull}
                          <ArrowUpRight className="w-4 h-4" />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveStory(leadArticle)}
                          className="inline-flex items-center gap-1.5 px-4.5 py-2.5 rounded-full bg-gray-900 dark:bg-white hover:bg-[#C81E1E] dark:hover:bg-red-500 text-white dark:text-gray-900 dark:hover:text-white text-xs sm:text-sm font-bold transition shadow-xs cursor-pointer"
                        >
                          {t.home.readFull}
                          <ArrowUpRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.article>
              )}

              {/* Rest of Live News Grid */}
              {restArticles.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif font-extrabold text-xl text-gray-900 dark:text-white flex items-center gap-2">
                      <Radio className="w-5 h-5 text-[#C81E1E] dark:text-red-400" />
                      {t.home.latestHeading}
                    </h2>
                    <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                      {restArticles.length} {t.home.liveStoriesCount}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                    {restArticles.map((item, idx) => (
                      <motion.article
                        key={item.id}
                        initial={{ opacity: 0, y: 14 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.08 }}
                        transition={{
                          duration: 0.28,
                          delay: Math.min(idx * 0.04, 0.2),
                          ease: "easeOut",
                        }}
                        className="group bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] overflow-hidden shadow-2xs hover:shadow-lg dark:hover:shadow-black/35 hover:-translate-y-0.5 transition-all duration-300 flex flex-col"
                      >
                        {item.image ? (
                          <button
                            type="button"
                            onClick={() => setActiveStory(item)}
                            className="relative block aspect-[16/10] w-full overflow-hidden bg-gray-100 dark:bg-gray-900 text-left cursor-pointer"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.image}
                              alt={item.imageAlt}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10" />
                            <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-[11px] font-semibold border border-white/15">
                                <MapPin className="w-3 h-3 text-amber-300" />
                                {item.tehsil}
                              </span>
                              {item.isOfficialPress &&
                                item.image?.startsWith("http") && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/90 text-white text-[10px] font-extrabold">
                                    OFFICIAL
                                  </span>
                                )}
                            </div>
                          </button>
                        ) : (
                          <div className="h-1 w-full bg-gradient-to-r from-[#C81E1E] via-amber-500 to-emerald-500 opacity-80" />
                        )}

                        <div className="p-4 sm:p-5 flex flex-col justify-between flex-1">
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 dark:bg-red-500/15 text-[#C81E1E] dark:text-red-300 font-bold shrink-0">
                                  <MapPin className="w-3 h-3" />
                                  {item.tehsil}
                                </span>
                                <span className="truncate">{item.category}</span>
                              </div>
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
                              <h3 className="font-serif font-bold text-base sm:text-lg text-gray-900 dark:text-white group-hover:text-[#C81E1E] dark:group-hover:text-red-400 transition leading-snug line-clamp-3">
                                {item.title}
                              </h3>
                            </button>

                            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-2 line-clamp-3 leading-relaxed">
                              {item.excerpt}
                            </p>
                          </div>

                          <div className="mt-4 pt-3 border-t border-gray-100 dark:border-white/5 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold truncate">
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{item.source}</span>
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.86 }}
                                onClick={() => toggleSaveStory(item)}
                                aria-label="Bookmark story"
                                className={`p-2 rounded-xl border text-xs transition cursor-pointer ${
                                  isStorySaved(item.id)
                                    ? "bg-[#C81E1E]/10 border-[#C81E1E]/30 text-[#C81E1E] dark:bg-red-500/15 dark:text-red-400"
                                    : "bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-100"
                                }`}
                              >
                                <Bookmark
                                  className={`w-3.5 h-3.5 ${
                                    isStorySaved(item.id) ? "fill-current" : ""
                                  }`}
                                />
                              </motion.button>
                              <button
                                type="button"
                                onClick={() => toggleListen(item)}
                                aria-label="Listen to headline"
                                className={`inline-flex items-center gap-1 p-2 rounded-xl border text-xs transition cursor-pointer ${
                                  speakingId === item.id
                                    ? "bg-[#C81E1E] border-[#C81E1E] text-white"
                                    : "bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-100"
                                }`}
                              >
                                {speakingId === item.id ? (
                                  <AudioWaveBars className="text-white" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                              {item.slug ? (
                                <Link
                                  href={`/news/${item.slug}`}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gray-900 dark:bg-white/10 hover:bg-[#C81E1E] dark:hover:bg-red-500 text-white text-xs font-bold transition"
                                >
                                  {lang === "hi" ? "पढ़ें" : "Read"}
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </Link>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setActiveStory(item)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gray-900 dark:bg-white/10 hover:bg-[#C81E1E] dark:hover:bg-red-500 text-white text-xs font-bold transition cursor-pointer"
                                >
                                  {lang === "hi" ? "पढ़ें" : "Read"}
                                  <ArrowUpRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </motion.article>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sidebar Rail: Featured Podcast + Fake vs Fact + Awaaz Kathua + Power Alerts */}
        <aside className="lg:col-span-4 flex flex-col gap-5 min-w-0">
          {/* Desktop Top Featured Podcast Card (Compact side-by-side so Rumour Buster stays visible right below!) */}
          <div className="hidden lg:block">
            <PodcastPromoCard />
          </div>

          {/* WhatsApp Rumour Buster */}
          <div className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] overflow-hidden shadow-2xs">
            <div className="bg-[#111827] dark:bg-[#0B0E13] text-white px-4 py-3.5 flex items-center justify-between">
              <h2 className="font-bold text-sm flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                {t.home.factCheckTitle}
              </h2>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white/10 text-amber-300">
                {t.home.factCheckBadge}
              </span>
            </div>
            <div className="p-4 space-y-3">
              {localizedFactChecks.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-gray-400 text-center py-4">
                  {lang === "hi"
                    ? "फ़िलहाल कोई सक्रिय फ़ैक्ट-चेक नहीं है।"
                    : "No active fact-checks right now."}
                </p>
              ) : (
                localizedFactChecks.map((fc) => (
                <div
                  key={fc.id}
                  className="p-3.5 rounded-2xl bg-[var(--bg-subtle)] border border-gray-200/60 dark:border-white/5"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        fc.verdict === "SACH"
                          ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                          : "bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300"
                      }`}
                    >
                      {fc.verdict === "SACH" ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                      {getLocalizedVerdict(fc.verdict, lang)}
                    </span>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400 font-semibold">
                      {fc.verifiedBy}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-gray-900 dark:text-white leading-snug">
                    {fc.claim}
                  </p>
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 leading-relaxed">
                    {fc.explanation}
                  </p>
                </div>
                ))
              )}
            </div>
          </div>

          {/* Awaaz Kathua Snapshot */}
          <div className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-4 sm:p-5 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-sm sm:text-base text-gray-900 dark:text-white flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#C81E1E] dark:text-red-400" />
                {t.home.awaazTrackerTitle}
              </h2>
              <Link
                href="/awaaz"
                className="text-xs font-extrabold text-[#C81E1E] dark:text-red-400 hover:underline"
              >
                {t.home.reportPlus}
              </Link>
            </div>
            <div className="space-y-2.5">
              {localizedIssues.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-gray-400 text-center py-4">
                  {lang === "hi"
                    ? "अभी कोई स्वीकृत नागरिक शिकायत नहीं है।"
                    : "No verified citizen reports yet. Submit one above."}
                </p>
              ) : (
                localizedIssues.slice(0, 3).map((issue) => (
                <Link
                  key={issue.id}
                  href="/awaaz"
                  className="block p-3.5 rounded-2xl border border-gray-200/70 dark:border-white/5 hover:border-[#C81E1E]/40 hover:bg-rose-50/30 dark:hover:bg-white/5 transition"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-gray-500 dark:text-gray-400">
                      {TEHSIL_LABELS[lang][issue.tehsil]}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-bold ${
                        issue.status === "Resolved"
                          ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                          : issue.status === "Action Taken"
                          ? "bg-sky-100 dark:bg-sky-500/20 text-sky-800 dark:text-sky-300"
                          : "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300"
                      }`}
                    >
                      {getLocalizedIssueStatus(issue.status, lang)}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-gray-900 dark:text-gray-100 mt-1.5 line-clamp-2 leading-snug">
                    {issue.title}
                  </p>
                </Link>
                ))
              )}
            </div>
          </div>

          {/* Power Cut Alerts */}
          <div className="bg-amber-50/80 dark:bg-amber-500/10 rounded-3xl border border-amber-200/80 dark:border-amber-500/20 p-4 sm:p-5">
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="font-bold text-sm text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                {t.home.powerAlertsTitle}
              </h2>
              <Link
                href="/utility"
                className="text-xs font-bold text-amber-900 dark:text-amber-300 hover:underline"
              >
                {t.home.details}
              </Link>
            </div>
            <div className="space-y-2">
              {localizedPowerAlerts.length === 0 ? (
                <p className="text-xs text-amber-900/70 dark:text-amber-200/70 text-center py-3">
                  {lang === "hi"
                    ? "कोई निर्धारित बिजली कटौती नहीं।"
                    : "No scheduled power cuts right now."}
                </p>
              ) : (
                localizedPowerAlerts.map((p) => (
                <div
                  key={p.feeder}
                  className="bg-white/95 dark:bg-[#161B22] rounded-2xl p-3 border border-amber-200/70 dark:border-amber-500/15 shadow-2xs"
                >
                  <p className="text-xs font-bold text-gray-900 dark:text-white">
                    {p.areas}
                  </p>
                  <p className="text-[11px] font-extrabold text-amber-800 dark:text-amber-300 mt-0.5">
                    {p.timing}
                  </p>
                </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Zero-Redirect In-App Story Reader */}
      <LiveStoryReaderModal
        article={activeStory}
        onClose={() => setActiveStory(null)}
      />
    </div>
  );
}
