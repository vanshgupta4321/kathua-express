"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { LiveDot } from "@/components/EditorialMotion";
import {
  ArrowUpRight,
  Bookmark,
  Clock,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { NewsArticle } from "@/lib/kathua-data";

export { useSavedSlugs } from "@/lib/preferences";

export default function NewsCard({
  article,
  variant = "grid",
  isSaved = false,
  onToggleSave,
}: {
  article: NewsArticle;
  variant?: "hero" | "grid";
  isSaved?: boolean;
  onToggleSave?: (slug: string) => void;
}) {
  if (variant === "hero") {
    return (
      <article className="group bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] overflow-hidden shadow-xs hover:shadow-xl dark:hover:shadow-black/40 transition-all duration-300">
        {/* Cinematic Editorial Photo Hero */}
        <Link
          href={`/news/${article.slug}`}
          className="relative block aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-gray-900"
        >
          <Image
            src={article.image}
            alt={article.imageAlt}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 66vw"
            className="object-cover group-hover:scale-[1.03] transition-transform duration-700 ease-out"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/10" />

          {/* Clean Top Floating Badges */}
          <div className="absolute top-4 inset-x-4 sm:top-5 sm:inset-x-6 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C81E1E] text-white text-[11px] font-bold tracking-wide shadow-md">
                <LiveDot color="white" />
                TOP STORY
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md text-white text-[11px] font-semibold border border-white/15">
                <MapPin className="w-3 h-3 text-amber-300" />
                {article.tehsil}
              </span>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md text-white text-[11px] font-bold border border-white/15">
              {article.language}
            </span>
          </div>

          {/* Bottom Overlaid Editorial Headline */}
          <div className="absolute bottom-0 inset-x-0 p-4 sm:p-6 text-white">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-white/85 mb-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/30 text-emerald-200 font-semibold">
                <ShieldCheck className="w-3 h-3" />
                {article.sourceLabel}
              </span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {article.readTime}
              </span>
              <span>·</span>
              <span>{article.publishedAt}</span>
            </div>
            <h2 className="font-serif font-bold text-xl sm:text-2xl lg:text-[1.75rem] leading-snug tracking-tight text-white">
              {article.title}
            </h2>
          </div>
        </Link>

        {/* Airy 30-Second Quick Brief */}
        <div className="p-4 sm:p-6 space-y-4">
          <div className="bg-[var(--bg-subtle)] rounded-2xl border border-gray-200/70 dark:border-white/5 p-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-red-400 flex items-center gap-1.5 mb-2.5">
              <Sparkles className="w-3.5 h-3.5" />
              30-Second Brief
            </p>
            <ul className="space-y-2">
              {article.summaryBullets.map((b, i) => (
                <li
                  key={i}
                  className="text-xs sm:text-sm text-gray-800 dark:text-gray-200 font-medium flex items-start gap-2.5 leading-relaxed"
                >
                  <span className="w-4.5 h-4.5 rounded-full bg-[#C81E1E]/10 dark:bg-red-500/20 text-[#C81E1E] dark:text-red-300 text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
              {article.category}
            </span>
            <div className="flex items-center gap-2">
              {onToggleSave && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.86 }}
                  onClick={() => onToggleSave(article.slug)}
                  aria-label={isSaved ? "Remove bookmark" : "Save article"}
                  className={`p-2.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    isSaved
                      ? "bg-[#C81E1E]/10 border-[#C81E1E]/30 text-[#C81E1E] dark:bg-red-500/15 dark:border-red-500/30 dark:text-red-400"
                      : "bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10"
                  }`}
                >
                  <Bookmark
                    className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`}
                  />
                </motion.button>
              )}
              <Link
                href={`/news/${article.slug}`}
                className="inline-flex items-center gap-1.5 px-4.5 py-2.5 rounded-xl bg-gray-900 dark:bg-white hover:bg-[#C81E1E] dark:hover:bg-red-500 text-white dark:text-gray-900 dark:hover:text-white text-xs sm:text-sm font-bold transition shadow-xs"
              >
                Read Story
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] overflow-hidden shadow-2xs hover:shadow-lg dark:hover:shadow-black/35 hover:-translate-y-0.5 transition-all duration-300 flex flex-col">
      <Link
        href={`/news/${article.slug}`}
        className="relative block aspect-[16/10] w-full overflow-hidden bg-gray-100 dark:bg-gray-900"
      >
        <Image
          src={article.image}
          alt={article.imageAlt}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10" />
        <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-[11px] font-semibold border border-white/15">
            <MapPin className="w-3 h-3 text-amber-300" />
            {article.tehsil}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-white/90 dark:bg-black/65 text-gray-900 dark:text-white text-[10px] font-bold backdrop-blur-xs">
            {article.language}
          </span>
        </div>
      </Link>

      <div className="p-4 sm:p-5 flex flex-col justify-between flex-1">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold text-gray-500 dark:text-gray-400 mb-2">
            <span className="text-[#C81E1E] dark:text-red-400 font-bold">
              {article.category}
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {article.readTime}
            </span>
          </div>

          <Link href={`/news/${article.slug}`}>
            <h3 className="font-serif font-bold text-base sm:text-lg text-gray-900 dark:text-white group-hover:text-[#C81E1E] dark:group-hover:text-red-400 transition leading-snug line-clamp-2">
              {article.title}
            </h3>
          </Link>

          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-2 line-clamp-2 leading-relaxed">
            {article.excerpt}
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-gray-100 dark:border-white/5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold truncate">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{article.publishedAt}</span>
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleSave && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.86 }}
                onClick={() => onToggleSave(article.slug)}
                aria-label={isSaved ? "Remove bookmark" : "Save article"}
                className={`p-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                  isSaved
                    ? "bg-[#C81E1E]/10 border-[#C81E1E]/30 text-[#C81E1E] dark:bg-red-500/15 dark:border-red-500/30 dark:text-red-400"
                    : "bg-gray-50 dark:bg-white/5 border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10"
                }`}
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${isSaved ? "fill-current" : ""}`}
                />
              </motion.button>
            )}
            <Link
              href={`/news/${article.slug}`}
              className="px-3.5 py-1.5 rounded-xl bg-gray-900 dark:bg-white/10 hover:bg-[#C81E1E] dark:hover:bg-red-500 text-white text-xs font-bold transition"
            >
              Read
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
