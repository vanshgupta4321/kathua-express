"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Briefcase,
  Clock,
  ExternalLink,
  MapPin,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { LiveDot } from "@/components/EditorialMotion";
import { useLanguage } from "@/lib/preferences";
import { UI_COPY } from "@/lib/i18n";
import type {
  LiveJobItem,
  LiveJobsPayload,
  LiveJobType,
} from "@/lib/live-jobs";

const FILTER_TYPES: Array<"All" | LiveJobType> = [
  "All",
  "Kathua Local",
  "JKSSB / Govt",
  "Medical / GMC",
  "Admit Card / Result",
  "J&K Recruitment",
];

const TYPE_LABELS_HI: Record<"All" | LiveJobType, string> = {
  All: "सभी भर्तियाँ",
  "Kathua Local": "कठुआ लोकल",
  "JKSSB / Govt": "JKSSB / सरकारी",
  "Medical / GMC": "मेडिकल / GMC",
  "Admit Card / Result": "एडमिट कार्ड / रिजल्ट",
  "J&K Recruitment": "J&K भर्ती",
};

const OFFICIAL_PORTALS = [
  { name: "JKSSB Official", url: "https://jkssb.nic.in/" },
  { name: "JKPSC Official", url: "https://jkpsc.nic.in/" },
  {
    name: "Kathua NIC Recruitment",
    url: "https://kathua.nic.in/notice_category/recruitment/",
  },
  { name: "GMC Kathua", url: "https://gmckathua.in/" },
  { name: "NCS India Jobs", url: "https://www.ncs.gov.in/" },
];

export default function JobsPage() {
  const { lang } = useLanguage();
  const t = UI_COPY[lang].jobs;

  const [payload, setPayload] = useState<LiveJobsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<"All" | LiveJobType>("All");
  const [query, setQuery] = useState("");

  const loadJobs = useCallback(async () => {
    try {
      const res = await fetch("/api/live-jobs", { cache: "no-store" });
      if (!res.ok) return null;
      return (await res.json()) as LiveJobsPayload;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadJobs().then((data) => {
      if (!active) return;
      if (data) setPayload(data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadJobs]);

  const handleRefresh = async () => {
    setLoading(true);
    const data = await loadJobs();
    if (data) setPayload(data);
    setLoading(false);
  };

  const rawJobs: LiveJobItem[] =
    lang === "hi" ? payload?.jobsHi ?? [] : payload?.jobsEn ?? [];

  const q = query.trim().toLowerCase();
  const visibleJobs = rawJobs.filter((job) => {
    if (selectedType !== "All" && job.type !== selectedType) return false;
    if (
      q &&
      !job.title.toLowerCase().includes(q) &&
      !job.source.toLowerCase().includes(q) &&
      !job.location.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const badgeStyle = (type: LiveJobType) => {
    switch (type) {
      case "Kathua Local":
        return "bg-rose-50 dark:bg-red-500/15 text-[#C81E1E] dark:text-red-300 border-rose-200/80 dark:border-red-500/25";
      case "JKSSB / Govt":
        return "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border-indigo-200/80 dark:border-indigo-500/25";
      case "Medical / GMC":
        return "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/25";
      case "Admit Card / Result":
        return "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-500/25";
      default:
        return "bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300 border-sky-200/80 dark:border-sky-500/25";
    }
  };

  return (
    <AppShell>
      <div className="space-y-5 sm:space-y-6">
        {/* Header */}
        <header className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-5 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <LiveDot color="emerald" />
                {lang === "hi"
                  ? "लाइव J&K और कठुआ भर्ती अलर्ट"
                  : "Live J&K & Kathua Job Alerts"}
              </span>
              <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-gray-900 dark:text-white mt-1">
                {t.title}
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {lang === "hi"
                  ? "JKSSB, JKPSC, GMC कठुआ और जम्मू-कश्मीर की ताज़ा भर्तियाँ और नोटिफिकेशन सीधे लाइव फ़ीड से।"
                  : "Real-time JKSSB, JKPSC, GMC Kathua & J&K recruitment notifications fetched live."}
              </p>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 dark:bg-white/5 hover:bg-gray-200/80 dark:hover:bg-white/10 text-xs font-bold text-gray-800 dark:text-gray-200 transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
              {loading
                ? lang === "hi"
                  ? "अपडेट हो रहा है..."
                  : "Syncing..."
                : lang === "hi"
                ? "रिफ्रेश करें"
                : "Refresh Live"}
            </button>
          </div>

          {/* Official Government Portals Quick Links */}
          <div className="pt-3 border-t border-gray-100 dark:border-white/5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-2">
              {lang === "hi"
                ? "आधिकारिक पोर्टल (सीधे आवेदन करें)"
                : "Official Portals (Direct Verify & Apply)"}
            </p>
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
              {OFFICIAL_PORTALS.map((portal) => (
                <a
                  key={portal.name}
                  href={portal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-50 dark:bg-white/5 hover:bg-rose-50 dark:hover:bg-red-500/15 border border-gray-200/80 dark:border-white/10 hover:border-[#C81E1E]/40 text-xs font-semibold text-gray-800 dark:text-gray-200 hover:text-[#C81E1E] dark:hover:text-red-300 whitespace-nowrap transition shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  {portal.name}
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
              ))}
            </div>
          </div>
        </header>

        {/* Search + Filter Bar */}
        <section className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] p-3.5 sm:p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === "hi"
                  ? "खोजें: JKSSB, कठुआ, नर्स, ड्राइवर, शिक्षक..."
                  : "Search jobs: JKSSB, Kathua, Nurse, Driver, Lecturer..."
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50 dark:bg-[#0E1116] text-sm focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/25 focus:border-[#C81E1E]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {FILTER_TYPES.map((type) => {
              const active = selectedType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedType(type)}
                  className={`relative px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 ${
                    active
                      ? "text-white"
                      : "bg-gray-100/90 dark:bg-white/5 text-gray-700 dark:text-gray-300 hover:bg-gray-200/80 dark:hover:bg-white/10"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="jobs-filter-pill"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#C81E1E] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">
                    {lang === "hi" ? TYPE_LABELS_HI[type] : type}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Live Jobs Grid */}
        {loading && rawJobs.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-44 rounded-2xl bg-gray-200/70 dark:bg-white/5 animate-pulse"
              />
            ))}
          </div>
        ) : visibleJobs.length === 0 ? (
          <div className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-10 text-center space-y-3">
            <Briefcase className="w-8 h-8 text-gray-400 mx-auto" />
            <p className="font-serif font-bold text-lg text-gray-900 dark:text-white">
              {lang === "hi"
                ? "इस फ़िल्टर में अभी कोई भर्ती नहीं मिली"
                : "No live job alerts match this filter"}
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedType("All");
                setQuery("");
              }}
              className="px-4 py-2 rounded-full bg-[#C81E1E] text-white text-xs font-bold cursor-pointer hover:bg-[#991B1B] transition"
            >
              {lang === "hi" ? "सभी भर्तियाँ देखें" : "Show All Live Jobs"}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleJobs.map((job, idx) => (
              <motion.article
                key={job.id}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.08 }}
                transition={{
                  duration: 0.26,
                  delay: Math.min(idx * 0.035, 0.18),
                  ease: "easeOut",
                }}
                className="group bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] p-5 flex flex-col justify-between gap-3.5 hover:shadow-md dark:hover:shadow-black/30 hover:-translate-y-0.5 transition-all duration-300"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badgeStyle(
                        job.type
                      )}`}
                    >
                      {lang === "hi" ? TYPE_LABELS_HI[job.type] : job.type}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 dark:text-gray-400 shrink-0">
                      <Clock className="w-3 h-3" />
                      {job.publishedAt}
                    </span>
                  </div>

                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block mt-2.5"
                  >
                    <h2 className="font-serif font-bold text-base sm:text-lg text-gray-900 dark:text-white group-hover:text-[#C81E1E] dark:group-hover:text-red-400 transition leading-snug line-clamp-3">
                      {job.title}
                    </h2>
                  </a>

                  <div className="flex flex-wrap items-center gap-3 mt-2.5 text-xs font-medium text-gray-600 dark:text-gray-400">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#C81E1E] dark:text-red-400 shrink-0" />
                      {job.location}
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      {job.source}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-gray-100 dark:border-white/5 flex items-center justify-between gap-2">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `📢 ${job.title}\n\n🔗 ${job.url}\n\nVia The Kathua Express`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 transition"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    {lang === "hi" ? "शेयर" : "Share"}
                  </a>

                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gray-900 dark:bg-white/10 hover:bg-[#C81E1E] dark:hover:bg-red-500 text-white text-xs font-bold transition"
                  >
                    {lang === "hi" ? "पूरी जानकारी" : "View Details"}
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
