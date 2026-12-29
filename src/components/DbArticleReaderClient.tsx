"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Clock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import ArticleShareBar from "@/components/ArticleShareBar";
import { AudioWaveBars, ReadingProgressBar } from "@/components/EditorialMotion";
import type { PublicDbArticle } from "@/lib/server-posts";
import { speakArticleText, stopSpeaking } from "@/lib/speech";

export default function DbArticleReaderClient({
  article,
  related,
  canonicalUrl,
}: {
  article: PublicDbArticle;
  related: PublicDbArticle[];
  canonicalUrl: string;
}) {
  const [fontScale, setFontScale] = useState<"normal" | "large">("normal");
  const [isSpeaking, setIsSpeaking] = useState(false);

  const isHi = article.lang === "hi";
  const publishedDisplay = new Date(article.published_at).toLocaleString(
    isHi ? "hi-IN" : "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    }
  );

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [article.slug]);

  const toggleListen = () => {
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    speakArticleText(
      `${article.title}. ${article.body.join(" ")}`,
      article.lang,
      {
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      }
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="max-w-3xl mx-auto space-y-6"
    >
      <ReadingProgressBar />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-gray-700 dark:text-gray-200 hover:text-[#C81E1E] dark:hover:text-red-400 py-2 px-3.5 rounded-full bg-white dark:bg-[#161B22] border border-gray-200/80 dark:border-[#262C36] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          {isHi ? "मुख्य पृष्ठ" : "Back to Feed"}
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleListen}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs font-bold transition cursor-pointer ${
              isSpeaking
                ? "bg-[#C81E1E] border-[#C81E1E] text-white"
                : "bg-white dark:bg-[#161B22] border-gray-200/80 dark:border-[#262C36] text-gray-800 dark:text-gray-200"
            }`}
          >
            {isSpeaking ? (
              <>
                <AudioWaveBars className="text-white" />
                <Square className="w-3 h-3 fill-current" />
                {isHi ? "रोकें" : "Stop"}
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#C81E1E] dark:text-red-400" />
                {isHi ? "सुनें" : "Listen"}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              setFontScale((s) => (s === "normal" ? "large" : "normal"))
            }
            className="px-3.5 py-2 rounded-full bg-white dark:bg-[#161B22] border border-gray-200/80 dark:border-[#262C36] text-xs font-bold text-gray-700 dark:text-gray-200 cursor-pointer"
          >
            {fontScale === "normal" ? "A+" : "A-"}
          </button>
        </div>
      </div>

      <article className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] overflow-hidden shadow-xs">
        {article.image_url && (
          <div className="relative aspect-[16/9] w-full bg-gray-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={article.image_url}
              alt={article.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
          </div>
        )}

        <div className="p-5 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-500/15 text-[#C81E1E] dark:text-rose-300 border border-rose-200/80 dark:border-rose-500/25">
              <MapPin className="w-3.5 h-3.5" />
              {article.tehsil}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-200">
              {article.category}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/25">
              <ShieldCheck className="w-3.5 h-3.5" />
              {article.source}
            </span>
            <span className="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400">
              <Clock className="w-3.5 h-3.5" />
              {publishedDisplay} IST
            </span>
          </div>

          <h1 className="font-serif font-extrabold text-2xl sm:text-3xl lg:text-[2rem] text-gray-900 dark:text-white leading-tight tracking-tight">
            {article.title}
          </h1>

          {article.summary_bullets?.length > 0 && (
            <div className="bg-[var(--bg-subtle)] rounded-2xl border border-gray-200/70 dark:border-white/5 p-4 sm:p-5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-red-400 flex items-center gap-1.5 mb-3">
                <Sparkles className="w-4 h-4" />
                {isHi ? "मुख्य बिंदु" : "Key Highlights"}
              </p>
              <ul className="space-y-2.5">
                {article.summary_bullets.map((bullet, idx) => (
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
          )}

          <div
            className={`space-y-4 text-gray-800 dark:text-gray-200 leading-relaxed ${
              fontScale === "large"
                ? "text-lg sm:text-xl"
                : "text-base sm:text-[1.0625rem]"
            }`}
          >
            {article.body.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          <div className="pt-5 border-t border-gray-200/80 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <ArticleShareBar
              title={article.title}
              excerpt={article.excerpt}
              canonicalUrl={canonicalUrl}
            />
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {isHi ? "स्रोत:" : "Source:"}{" "}
              <span className="font-semibold text-gray-700 dark:text-gray-300">
                {article.source}
              </span>
            </p>
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-serif font-bold text-lg text-gray-900 dark:text-white">
            {isHi ? "संबंधित ख़बरें" : "Related News"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {related.map((item) => (
              <Link
                key={item.id}
                href={`/news/${item.slug}`}
                className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] p-4 hover:border-[#C81E1E]/40 hover:shadow-sm transition"
              >
                <span className="text-[11px] font-bold text-[#C81E1E] dark:text-red-400">
                  {item.tehsil} · {item.category}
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
