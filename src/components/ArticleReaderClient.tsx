"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Bookmark,
  Clock,
  Languages,
  MapPin,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import ArticleShareBar from "@/components/ArticleShareBar";
import { getCanonicalArticleUrl } from "@/lib/posts";
import { getLocalizedArticle, type NewsArticle } from "@/lib/kathua-data";
import { useLanguage, useSavedSlugs } from "@/lib/preferences";
import { speakArticleText, stopSpeaking } from "@/lib/speech";
import { AudioWaveBars, ReadingProgressBar } from "@/components/EditorialMotion";

export default function ArticleReaderClient({
  article,
  related,
}: {
  article: NewsArticle;
  related: NewsArticle[];
}) {
  const [fontScale, setFontScale] = useState<"normal" | "large">("normal");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const { lang, toggleLang } = useLanguage();
  const { savedSlugs, toggleSave } = useSavedSlugs();

  const localizedArticle = getLocalizedArticle(article, lang);
  const localizedRelated = related.map((item) =>
    getLocalizedArticle(item, lang)
  );
  const isSaved = savedSlugs.includes(article.slug);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [article.slug, lang]);

  const toggleListen = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    const fullText = `${localizedArticle.title}. ${localizedArticle.summaryBullets.join(". ")}. ${localizedArticle.body.join(" ")}`;
    setIsSpeaking(true);
    speakArticleText(fullText, lang, {
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleToggleLanguage = () => {
    if (isSpeaking && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    toggleLang();
  };

  const canonicalUrl = getCanonicalArticleUrl(article.slug);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="max-w-3xl mx-auto space-y-6"
    >
      <ReadingProgressBar />
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-200 hover:text-[#C81E1E] dark:hover:text-red-400 py-2 px-3.5 rounded-full bg-white dark:bg-[#161B22] border border-gray-200/80 dark:border-[#262C36] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Feed
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleToggleLanguage}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-rose-50 dark:bg-red-500/15 border border-rose-200/80 dark:border-red-500/30 text-[#C81E1E] dark:text-red-300 text-xs font-extrabold hover:bg-rose-100 dark:hover:bg-red-500/25 cursor-pointer transition"
            aria-label="Translate article between English and Hindi"
          >
            <Languages className="w-3.5 h-3.5" />
            {lang === "en" ? "हिन्दी में पढ़ें" : "Read in EN"}
          </button>

          <button
            type="button"
            onClick={toggleListen}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition cursor-pointer ${
              isSpeaking
                ? "bg-[#C81E1E] border-[#C81E1E] text-white shadow-sm"
                : "bg-white dark:bg-[#161B22] border-gray-200/80 dark:border-[#262C36] text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5"
            }`}
            aria-label={isSpeaking ? "Stop audio reading" : "Listen to story"}
          >
            {isSpeaking ? (
              <>
                <AudioWaveBars className="text-white" />
                <Square className="w-3 h-3 fill-current" />
                Stop
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#C81E1E] dark:text-red-400" />
                Suno
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              setFontScale((s) => (s === "normal" ? "large" : "normal"))
            }
            className="px-3.5 py-2 rounded-full bg-white dark:bg-[#161B22] border border-gray-200/80 dark:border-[#262C36] text-xs font-bold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer transition"
            aria-label="Toggle reading text size"
          >
            {fontScale === "normal" ? "A+" : "A-"}
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.86 }}
            onClick={() => toggleSave(article.slug)}
            className={`p-2 rounded-full border transition cursor-pointer ${
              isSaved
                ? "bg-[#C81E1E]/10 border-[#C81E1E]/30 text-[#C81E1E] dark:bg-red-500/15 dark:border-red-500/30 dark:text-red-400"
                : "bg-white dark:bg-[#161B22] border-gray-200/80 dark:border-[#262C36] text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-white/5"
            }`}
            aria-label={isSaved ? "Remove bookmark" : "Save story"}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} />
          </motion.button>
        </div>
      </div>

      {/* Main Article Card */}
      <article className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] overflow-hidden shadow-xs">
        <div className="relative aspect-[16/9] w-full bg-gray-900">
          <Image
            src={article.image}
            alt={article.imageAlt}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 768px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-semibold text-white/90">
            <span className="truncate">{article.imageAlt}</span>
            <span className="px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-xs shrink-0 ml-2">
              {localizedArticle.language}
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-8 space-y-6">
          {/* Meta Badges */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 text-[#C81E1E] dark:text-rose-300 border border-rose-200/80 dark:border-rose-500/25">
              <MapPin className="w-3.5 h-3.5" />
              {localizedArticle.tehsil}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/25">
              <ShieldCheck className="w-3.5 h-3.5" />
              {localizedArticle.sourceLabel}
            </span>
            <span className="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400">
              <Clock className="w-3.5 h-3.5" />
              {localizedArticle.readTime} · {localizedArticle.publishedAt}
            </span>
          </div>

          {/* Headline */}
          <h1 className="font-serif font-extrabold text-2xl sm:text-3xl lg:text-[2rem] text-gray-900 dark:text-white leading-tight tracking-tight">
            {localizedArticle.title}
          </h1>

          {/* 30-Second 3-Bullet Summary Box */}
          <div className="bg-[var(--bg-subtle)] rounded-2xl border border-gray-200/70 dark:border-white/5 p-4 sm:p-5">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-red-400 flex items-center gap-1.5 mb-3">
              <Sparkles className="w-4 h-4" />
              {lang === "hi"
                ? "30-सेकंड संक्षेप (3 मुख्य बातें)"
                : "30-Second Brief (3 Key Points)"}
            </p>
            <ul className="space-y-2.5">
              {localizedArticle.summaryBullets.map((bullet, idx) => (
                <li
                  key={idx}
                  className={`flex items-start gap-2.5 text-gray-800 dark:text-gray-200 font-medium leading-relaxed ${
                    fontScale === "large" ? "text-base" : "text-sm"
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-[#C81E1E] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Body Paragraphs */}
          <div
            className={`space-y-4 text-gray-800 dark:text-gray-200 leading-relaxed ${
              fontScale === "large" ? "text-lg sm:text-xl" : "text-base sm:text-[1.0625rem]"
            }`}
          >
            {localizedArticle.body.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          {/* Share & Attribution Strip */}
          <div className="pt-5 border-t border-gray-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <ArticleShareBar
              title={localizedArticle.title}
              excerpt={localizedArticle.summaryBullets[0]}
              canonicalUrl={canonicalUrl}
            />

            <p className="text-xs text-gray-500 dark:text-gray-400">
              Source: <span className="font-semibold text-gray-700 dark:text-gray-300">{localizedArticle.sourceLabel}</span>
            </p>
          </div>
        </div>
      </article>

      {/* Related Stories */}
      {localizedRelated.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif font-bold text-lg text-gray-900 dark:text-white">
            {lang === "hi"
              ? "कठुआ एक्सप्रेस से और ख़बरें"
              : "More from Kathua Express"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {localizedRelated.map((item) => (
              <Link
                key={item.slug}
                href={`/news/${item.slug}`}
                className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] p-4 hover:border-[#C81E1E]/40 hover:shadow-sm transition"
              >
                <span className="text-[11px] font-bold text-[#C81E1E] dark:text-red-400">
                  {item.tehsil} · {item.publishedAt}
                </span>
                <p className="font-serif font-bold text-sm sm:text-base text-gray-900 dark:text-white mt-1 line-clamp-2 leading-snug">
                  {item.title}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </motion.div>
  );
}
