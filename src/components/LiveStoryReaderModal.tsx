"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bookmark,
  Clock,
  ExternalLink,
  MapPin,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import Link from "next/link";
import ArticleShareBar from "@/components/ArticleShareBar";
import { getCanonicalArticleUrl } from "@/lib/posts";
import type { LiveFeedArticle } from "@/lib/live-feeds";
import { useLanguage, useSavedStories } from "@/lib/preferences";
import { CATEGORY_LABELS, TEHSIL_LABELS, UI_COPY } from "@/lib/i18n";
import { speakArticleText, stopSpeaking } from "@/lib/speech";
import { AudioWaveBars } from "@/components/EditorialMotion";

export default function LiveStoryReaderModal({
  article,
  onClose,
}: {
  article: LiveFeedArticle | null;
  onClose: () => void;
}) {
  const { lang } = useLanguage();
  const { isStorySaved, toggleSaveStory } = useSavedStories();
  const t = UI_COPY[lang];
  const [fontScale, setFontScale] = useState<"normal" | "large">("normal");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [readProgress, setReadProgress] = useState(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setReadProgress(100);
      return;
    }
    setReadProgress(Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)));
  };

  useEffect(() => {
    if (!article) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [article, onClose]);

  const handleClose = () => {
    stopSpeaking();
    setIsSpeaking(false);
    onClose();
  };

  const toggleListen = () => {
    if (!article) return;
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    speakArticleText(`${article.title}. ${article.body.join(" ")}`, lang, {
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const canonicalShareUrl = article
    ? article.slug
      ? getCanonicalArticleUrl(article.slug)
      : article.url && article.url !== "/"
      ? article.url
      : getCanonicalArticleUrl(null)
    : getCanonicalArticleUrl(null);

  return (
    <AnimatePresence>
      {article && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={handleClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={article.title}
            initial={{ y: 50, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
            className="w-full sm:max-w-2xl bg-white dark:bg-[#161B22] border border-gray-200/80 dark:border-[#262C36] rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Reading Progress Bar */}
            <div className="h-[3px] w-full bg-gray-100 dark:bg-white/5 shrink-0">
              <div
                className="h-full bg-gradient-to-r from-[#C81E1E] via-red-500 to-amber-500 transition-all duration-150 ease-out"
                style={{ width: `${readProgress}%` }}
              />
            </div>

            {/* Sticky Reader Top Bar */}
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5 border-b border-gray-200/80 dark:border-[#262C36] bg-white/95 dark:bg-[#161B22]/95 backdrop-blur-md shrink-0">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleListen}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-bold transition cursor-pointer ${
                    isSpeaking
                      ? "bg-[#C81E1E] border-[#C81E1E] text-white"
                      : "bg-gray-100 dark:bg-white/10 border-transparent text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-white/15"
                  }`}
                >
                  {isSpeaking ? (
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
                <button
                  type="button"
                  onClick={() =>
                    setFontScale((s) => (s === "normal" ? "large" : "normal"))
                  }
                  className="px-3 py-1.5 rounded-full bg-gray-100 dark:bg-white/10 text-xs font-bold text-gray-800 dark:text-gray-100 hover:bg-gray-200 dark:hover:bg-white/15 cursor-pointer transition"
                >
                  {fontScale === "normal" ? "A+" : "A-"}
                </button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.86 }}
                  onClick={() => toggleSaveStory(article)}
                  aria-label="Bookmark story"
                  className={`p-2 rounded-full transition cursor-pointer ${
                    isStorySaved(article.id)
                      ? "bg-[#C81E1E]/15 text-[#C81E1E] dark:text-red-400"
                      : "bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-white/15"
                  }`}
                >
                  <Bookmark
                    className={`w-4 h-4 ${
                      isStorySaved(article.id) ? "fill-current" : ""
                    }`}
                  />
                </motion.button>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close story"
                className="w-9 h-9 rounded-full bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 flex items-center justify-center text-gray-700 dark:text-gray-200 cursor-pointer transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Story Body */}
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="overflow-y-auto flex-1"
            >
              {article.image && (
                <div className="relative aspect-[16/9] w-full bg-gray-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={article.image}
                    alt={article.imageAlt}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-[11px] font-semibold text-white/95">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-xs">
                      <MapPin className="w-3 h-3 text-amber-300" />
                      {article.tehsil}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-black/65 backdrop-blur-xs text-white font-bold max-w-[60%] truncate">
                      {article.source}
                    </span>
                  </div>
                </div>
              )}

              <div className="p-5 sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 text-[#C81E1E] dark:text-rose-300 border border-rose-200/80 dark:border-rose-500/25">
                    <MapPin className="w-3.5 h-3.5" />
                    {TEHSIL_LABELS[lang][article.tehsil]}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200">
                    {CATEGORY_LABELS[lang][article.category]}
                  </span>
                  <span className="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400">
                    <Clock className="w-3.5 h-3.5" />
                    {article.publishedAt}
                  </span>
                </div>

                <h2 className="font-serif font-extrabold text-2xl sm:text-[1.75rem] text-gray-900 dark:text-white leading-tight">
                  {article.title}
                </h2>

                {/* 30-Second Quick Brief */}
                {article.summaryBullets.length > 0 && (
                  <div className="bg-[var(--bg-subtle)] rounded-2xl border border-gray-200/70 dark:border-white/5 p-4">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-red-400 flex items-center gap-1.5 mb-2.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      {t.reader.keyHighlights}
                    </p>
                    <ul className="space-y-2">
                      {article.summaryBullets.map((b, i) => (
                        <li
                          key={i}
                          className={`flex items-start gap-2.5 text-gray-800 dark:text-gray-200 font-medium leading-relaxed ${
                            fontScale === "large" ? "text-base" : "text-sm"
                          }`}
                        >
                          <span className="w-4.5 h-4.5 rounded-full bg-[#C81E1E] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Full Clean Paragraphs (Inside Kathua Express!) */}
                <div
                  className={`space-y-4 text-gray-800 dark:text-gray-200 leading-relaxed ${
                    fontScale === "large" ? "text-lg" : "text-base"
                  }`}
                >
                  {article.body.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>

                {/* Share & Attribution with Real Canonical Article URL */}
                <div className="pt-4 border-t border-gray-200/80 dark:border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {article.slug && (
                      <Link
                        href={`/news/${article.slug}`}
                        onClick={handleClose}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#C81E1E] hover:bg-[#991B1B] text-white text-xs font-bold transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        {lang === "hi" ? "पूरा लेख खोलें" : "Open Article Page"}
                      </Link>
                    )}
                    {!article.slug && article.url && article.url !== "/" && (
                      <a
                        href={article.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#C81E1E] hover:bg-[#991B1B] text-white text-xs font-bold transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        {article.isOfficialPress
                          ? lang === "hi"
                            ? "आधिकारिक प्रेस नोट देखें"
                            : "Official Press Release"
                          : lang === "hi"
                          ? "मूल रिपोर्ट पढ़ें"
                          : "Read Full Report"}
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <ArticleShareBar
                      title={article.title}
                      excerpt={article.summaryBullets?.[0] || article.excerpt}
                      canonicalUrl={canonicalShareUrl}
                      compact
                    />
                    <span className="inline-flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      {t.reader.sourcePrefix} {article.source}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
