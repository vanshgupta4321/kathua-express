"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { startTransition, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUp,
  Bookmark,
  Briefcase,
  ChevronRight,
  CloudSun,
  Home,
  Info,
  Languages,
  Megaphone,
  Menu,
  Moon,
  PhoneCall,
  Search,
  Sun,
  TrafficCone,
  X,
} from "lucide-react";
import { useLanguage, useSavedStories, useTheme } from "@/lib/preferences";
import { useLiveFeed } from "@/lib/use-live-feed";
import {
  usePublicPosts,
  usePublicSiteData,
  usePublicUtilities,
} from "@/lib/use-public-db";
import type { LiveFeedArticle } from "@/lib/live-feeds";
import LiveStoryReaderModal from "@/components/LiveStoryReaderModal";
import { LiveDot } from "@/components/EditorialMotion";
import { TEHSIL_LABELS, UI_COPY } from "@/lib/i18n";
import {
  getLocalizedContacts,
  getLocalizedFactChecks,
  getLocalizedPowerAlerts,
  getLocalizedStatusBadge,
  getLocalizedUtilities,
} from "@/lib/localized-data";

const PRIMARY_NAV = [
  { href: "/", key: "home" as const, icon: Home },
  { href: "/utility", key: "utility" as const, icon: TrafficCone },
  { href: "/awaaz", key: "awaaz" as const, icon: Megaphone },
  { href: "/jobs", key: "jobs" as const, icon: Briefcase },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang } = useLanguage();
  const t = UI_COPY[lang];
  const { savedStories } = useSavedStories();
  const { data: liveData } = useLiveFeed();
  const dbPosts = usePublicPosts();
  const liveKathuaTemp = liveData?.weather?.kathuaC ?? 15;
  const localizedUtilities = usePublicUtilities(
    getLocalizedUtilities(lang),
    lang
  );
  const { contacts: localizedContacts } = usePublicSiteData(lang, {
    factChecks: getLocalizedFactChecks(lang),
    powerAlerts: getLocalizedPowerAlerts(lang),
    contacts: getLocalizedContacts(lang),
  });

  const [activeSheet, setActiveSheet] = useState<{
    type: "search" | "emergency" | "more";
    path: string;
  } | null>(null);
  const [query, setQuery] = useState("");
  const [searchStory, setSearchStory] = useState<LiveFeedArticle | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [currentYear, setCurrentYear] = useState<number | null>(null);

  useEffect(() => {
    startTransition(() => setCurrentYear(new Date().getFullYear()));
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 360);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const searchOpen =
    activeSheet?.type === "search" && activeSheet.path === pathname;
  const emergencyOpen =
    activeSheet?.type === "emergency" && activeSheet.path === pathname;
  const moreOpen =
    activeSheet?.type === "more" && activeSheet.path === pathname;

  const openSheet = (type: "search" | "emergency" | "more") =>
    setActiveSheet({ type, path: pathname });
  const closeSheet = () => setActiveSheet(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveSheet(null);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setActiveSheet((prev) =>
          prev?.type === "search" ? null : { type: "search", path: pathname }
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pathname]);

  const trimmed = query.trim().toLowerCase();
  const rssPool =
    lang === "hi"
      ? liveData?.articlesHi ?? []
      : liveData?.articlesEn ?? [];
  const adminLangPosts = dbPosts.filter((p) => p.lang === lang);
  const liveSearchPool = [...adminLangPosts, ...rssPool];
  const searchResults = trimmed
    ? liveSearchPool.filter(
        (item) =>
          item.title.toLowerCase().includes(trimmed) ||
          item.excerpt.toLowerCase().includes(trimmed) ||
          item.tehsil.toLowerCase().includes(trimmed) ||
          item.category.toLowerCase().includes(trimmed) ||
          item.source.toLowerCase().includes(trimmed)
      )
    : liveSearchPool.slice(0, 5);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-paper)] text-[var(--text-ink)] overflow-x-clip">
      {/* Smooth Continuous Horizontal Live Ticker Strip */}
      <div className="bg-[#111827] dark:bg-[#090B0F] text-white/90 text-[11px] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-8 flex items-center justify-between gap-2 sm:gap-3">
          <span className="inline-flex items-center gap-1.5 font-bold tracking-wide text-emerald-400 shrink-0 pr-2 border-r border-white/15 text-[10px] sm:text-[11px]">
            <LiveDot color="emerald" />
            <span className="hidden sm:inline">{t.liveBadge}</span>
            <span className="sm:hidden">{lang === "hi" ? "लाइव" : "LIVE"}</span>
          </span>

          <div className="relative flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_4%,black_96%,transparent)]">
            <div className="animate-ticker items-center">
              {[0, 1].map((dup) => (
                <div
                  key={dup}
                  aria-hidden={dup === 1}
                  className="flex items-center gap-6 pr-6 whitespace-nowrap"
                >
                  {localizedUtilities.map((u) => {
                    const displayLabel =
                      u.id === "weather" && liveData?.weather
                        ? `${lang === "hi" ? "कठुआ" : "Kathua"} ${liveData.weather.kathuaC}°C · ${lang === "hi" ? "बनी" : "Bani"} ${liveData.weather.baniC}°C`
                        : `${u.label}: ${getLocalizedStatusBadge(u.status, lang)}`;
                    return (
                      <Link
                        key={`${dup}-${u.id}`}
                        href="/utility"
                        className="inline-flex items-center gap-1.5 text-gray-200 hover:text-white transition shrink-0"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            u.status === "Clear"
                              ? "bg-emerald-400"
                              : u.status === "Caution"
                              ? "bg-amber-400"
                              : "bg-rose-400"
                          }`}
                        />
                        <span className="font-medium">{displayLabel}</span>
                      </Link>
                    );
                  })}
                  {liveSearchPool.slice(0, 3).map((story) => (
                    <button
                      key={`${dup}-${story.id}`}
                      type="button"
                      onClick={() => setSearchStory(story)}
                      className="inline-flex items-center gap-1.5 text-gray-300 hover:text-white transition shrink-0 cursor-pointer"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C81E1E]" />
                      <span className="font-medium">{story.title}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => openSheet("emergency")}
            className="hidden sm:inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 font-semibold shrink-0 pl-2 border-l border-white/15 cursor-pointer transition"
          >
            <PhoneCall className="w-3 h-3" />
            {t.sosShort}
          </button>
        </div>
      </div>

      {/* Frosted Glass Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/85 dark:bg-[#161B22]/85 backdrop-blur-xl border-b border-gray-200/80 dark:border-[#262C36] transition-colors">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-1.5 sm:gap-3">
          {/* Brand Masthead */}
          <Link
            href="/"
            className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink group"
          >
            <div className="relative w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl overflow-hidden ring-2 ring-[#C81E1E]/25 dark:ring-red-500/35 shadow-sm shrink-0 group-hover:scale-105 transition-transform">
              <Image
                src="/images/kathua-express-mic-logo.jpg"
                alt="The Kathua Express Logo"
                fill
                priority
                sizes="40px"
                className="object-cover"
              />
            </div>
            <div className="font-serif font-extrabold text-[11.5px] min-[385px]:text-[13px] sm:text-lg xl:text-xl tracking-tighter sm:tracking-tight flex items-baseline gap-1 whitespace-nowrap leading-none truncate">
              <span className="text-gray-900 dark:text-white">THE KATHUA</span>
              <span className="text-[#C81E1E] dark:text-red-400">EXPRESS</span>
            </div>
          </Link>

          {/* Desktop Navigation (Clean on Tablet + Desktop, zero wrapping!) */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-0.5 xl:gap-1 bg-gray-100/80 dark:bg-white/5 p-1 rounded-2xl border border-gray-200/60 dark:border-white/10 whitespace-nowrap"
          >
            {PRIMARY_NAV.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative px-2.5 xl:px-3.5 py-1.5 rounded-xl text-xs xl:text-sm font-semibold transition whitespace-nowrap ${
                    active
                      ? "text-[#C81E1E] dark:text-red-400"
                      : "text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-white dark:bg-[#222834] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{t.nav[item.key]}</span>
                </Link>
              );
            })}
            <Link
              href="/saved"
              className={`relative px-2.5 xl:px-3.5 py-1.5 rounded-xl text-xs xl:text-sm font-semibold transition inline-flex items-center gap-1.5 whitespace-nowrap ${
                pathname.startsWith("/saved")
                  ? "text-[#C81E1E] dark:text-red-400"
                  : "text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              {pathname.startsWith("/saved") && (
                <motion.span
                  layoutId="desktop-nav-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-white dark:bg-[#222834] shadow-xs"
                />
              )}
              <span className="relative z-10 inline-flex items-center gap-1.5">
                {t.nav.saved}
                {savedStories.length > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#C81E1E] text-white text-[10px] font-bold leading-4">
                    {savedStories.length}
                  </span>
                )}
              </span>
            </Link>
            <Link
              href="/about"
              className={`relative px-2.5 xl:px-3.5 py-1.5 rounded-xl text-xs xl:text-sm font-semibold transition whitespace-nowrap ${
                pathname.startsWith("/about")
                  ? "text-[#C81E1E] dark:text-red-400"
                  : "text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
              }`}
            >
              {pathname.startsWith("/about") && (
                <motion.span
                  layoutId="desktop-nav-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-white dark:bg-[#222834] shadow-xs"
                />
              )}
              <span className="relative z-10">{t.nav.trust}</span>
            </Link>
          </nav>

          {/* Right Quick Actions (Fits even 320px phones cleanly!) */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <Link
              href="/utility"
              className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sky-50/90 dark:bg-sky-500/10 text-sky-900 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/20 text-xs font-semibold hover:bg-sky-100 dark:hover:bg-sky-500/20 transition"
              title="Kathua Live Weather"
            >
              <CloudSun className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              {liveKathuaTemp}°C
            </Link>

            <button
              type="button"
              onClick={toggleLang}
              aria-label={
                lang === "en"
                  ? "Translate news to Hindi"
                  : "Translate news to English"
              }
              title={
                lang === "en"
                  ? "Switch news to हिन्दी"
                  : "Switch news to English"
              }
              className="h-9 sm:h-9.5 px-2.5 sm:px-3 rounded-full bg-rose-50 dark:bg-red-500/15 hover:bg-rose-100 dark:hover:bg-red-500/25 border border-rose-200/80 dark:border-red-500/30 inline-flex items-center justify-center gap-1 sm:gap-1.5 text-[#C81E1E] dark:text-red-300 text-xs font-extrabold transition cursor-pointer shrink-0"
            >
              <Languages className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span>{lang === "en" ? "हिं" : "EN"}</span>
            </button>

            <button
              type="button"
              onClick={() => openSheet("search")}
              aria-label="Search Kathua news"
              className="w-9 h-9 sm:w-auto sm:h-9.5 sm:px-3 rounded-full bg-gray-100/90 dark:bg-white/10 hover:bg-gray-200/80 dark:hover:bg-white/15 inline-flex items-center justify-center gap-2 text-gray-700 dark:text-gray-200 transition cursor-pointer shrink-0"
            >
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="hidden xl:inline text-xs font-medium text-gray-500 dark:text-gray-400">
                {t.nav.search}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
              }
              title={theme === "dark" ? "Light Mode" : "Dark Mode"}
              className="w-9 h-9 sm:w-9.5 sm:h-9.5 rounded-full bg-gray-100/90 dark:bg-white/10 hover:bg-gray-200/80 dark:hover:bg-white/15 inline-flex items-center justify-center text-gray-700 dark:text-amber-300 transition cursor-pointer shrink-0"
            >
              {theme === "dark" ? (
                <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              ) : (
                <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => openSheet("emergency")}
              aria-label="Emergency Helplines"
              title="24×7 Emergency Helplines"
              className="inline-flex lg:hidden w-9 h-9 sm:w-9.5 sm:h-9.5 rounded-full bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 border border-rose-200/80 dark:border-rose-500/30 items-center justify-center text-[#C81E1E] dark:text-rose-400 transition cursor-pointer shrink-0"
            >
              <PhoneCall className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </button>

            <Link
              href="/awaaz"
              className="hidden xl:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#C81E1E] hover:bg-[#991B1B] text-white text-xs font-bold shadow-sm hover:shadow transition whitespace-nowrap"
            >
              <Megaphone className="w-3.5 h-3.5" />
              {t.nav.reportIssue}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-7 pb-24 lg:pb-12 min-w-0">
        {children}
      </main>

      {/* Clean 4-Column Editorial Footer */}
      <footer className="bg-white dark:bg-[#161B22] border-t border-gray-200/80 dark:border-[#262C36] mt-auto pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
            {/* Col 1: Brand & Trust */}
            <div className="lg:col-span-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="relative w-10 h-10 rounded-xl overflow-hidden ring-2 ring-[#C81E1E]/25 shadow-sm shrink-0">
                  <Image
                    src="/images/kathua-express-mic-logo.jpg"
                    alt="Kathua Express Logo"
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                </div>
                <div className="leading-none">
                  <div className="font-serif font-extrabold text-lg tracking-tight flex items-baseline gap-1">
                    <span className="text-gray-900 dark:text-white">
                      THE KATHUA
                    </span>
                    <span className="text-[#C81E1E] dark:text-red-400">
                      EXPRESS
                    </span>
                  </div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-gray-500 dark:text-gray-400 mt-1">
                    {t.brandTagline}
                  </p>
                </div>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed max-w-sm">
                {t.footer.desc}
              </p>
              <span className="inline-block text-xs px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/20 font-semibold">
                {t.footer.adFree}
              </span>
            </div>

            {/* Col 2: Coverage & Sections */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-900 dark:text-white">
                {lang === "hi" ? "सेक्शन" : "Sections"}
              </h3>
              <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400 font-medium">
                <li>
                  <Link href="/" className="hover:text-[#C81E1E] dark:hover:text-red-400 transition">
                    {t.nav.home}
                  </Link>
                </li>
                <li>
                  <Link href="/jobs" className="hover:text-[#C81E1E] dark:hover:text-red-400 transition">
                    {t.nav.jobs}
                  </Link>
                </li>
                <li>
                  <Link href="/utility" className="hover:text-[#C81E1E] dark:hover:text-red-400 transition">
                    {t.nav.utility}
                  </Link>
                </li>
                <li>
                  <Link href="/awaaz" className="hover:text-[#C81E1E] dark:hover:text-red-400 transition">
                    {t.footer.awaaz}
                  </Link>
                </li>
                <li>
                  <Link href="/saved" className="hover:text-[#C81E1E] dark:hover:text-red-400 transition">
                    {t.nav.saved}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 3: Policies & Info */}
            <div className="lg:col-span-2 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-900 dark:text-white">
                {lang === "hi" ? "हमारे बारे में" : "About"}
              </h3>
              <ul className="space-y-2 text-sm text-gray-600 dark:text-gray-400 font-medium">
                <li>
                  <Link href="/about" className="hover:text-[#C81E1E] dark:hover:text-red-400 transition">
                    {t.footer.editorialPolicy}
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-[#C81E1E] dark:hover:text-red-400 transition">
                    {lang === "hi" ? "गोपनीयता नीति" : "Privacy Policy"}
                  </Link>
                </li>
                <li>
                  <Link href="/utility" className="hover:text-[#C81E1E] dark:hover:text-red-400 transition">
                    {t.footer.emergency}
                  </Link>
                </li>
                <li>
                  <Link href="/awaaz" className="hover:text-[#C81E1E] dark:hover:text-red-400 transition">
                    {lang === "hi" ? "शिकायत / सुझाव" : "Submit a Tip"}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 4: News Desk Contact */}
            <div className="lg:col-span-3 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-gray-900 dark:text-white">
                {lang === "hi" ? "न्यूज़ डेस्क" : "News Desk"}
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                {lang === "hi"
                  ? "कठुआ, हीरानगर, बिलावर, बसोहली और बनी की विश्वसनीय खबरें।"
                  : "Trusted local reporting across Kathua, Hiranagar, Billawar, Basohli & Bani."}
              </p>
              <button
                type="button"
                onClick={() => openSheet("emergency")}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200/70 dark:border-rose-500/25 text-xs font-bold text-[#C81E1E] dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition cursor-pointer"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                {t.sheets.emergencyNumbers}
              </button>
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-gray-200/80 dark:border-[#262C36] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
            <p>© {currentYear ?? "—"} The Kathua Express. {lang === "hi" ? "सर्वाधिकार सुरक्षित।" : "All rights reserved."}</p>
            <p>
              {lang === "hi"
                ? "कठुआ, जम्मू और कश्मीर"
                : "Kathua, Jammu & Kashmir"}
            </p>
          </div>
        </div>
      </footer>

      {/* Mobile & Tablet Fixed Frosted Bottom App Navigation */}
      <nav
        aria-label="Mobile app navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/90 dark:bg-[#161B22]/90 backdrop-blur-xl border-t border-gray-200/80 dark:border-[#262C36] shadow-[0_-6px_24px_rgba(0,0,0,0.06)] pb-safe"
      >
        <div className="grid grid-cols-5 h-15">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] leading-tight font-semibold transition min-w-0 ${
                  active
                    ? "text-[#C81E1E] dark:text-red-400"
                    : "text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-indicator"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    className="absolute top-0 w-7 h-0.5 rounded-full bg-[#C81E1E] dark:bg-red-400"
                  />
                )}
                <Icon className={`w-5 h-5 shrink-0 ${active ? "stroke-[2.4]" : ""}`} />
                <span className="truncate max-w-full">{t.nav[item.key]}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => openSheet("more")}
            className={`relative flex flex-col items-center justify-center gap-0.5 px-1 text-[10px] leading-tight font-semibold transition cursor-pointer min-w-0 ${
              moreOpen ||
              pathname.startsWith("/saved") ||
              pathname.startsWith("/about")
                ? "text-[#C81E1E] dark:text-red-400"
                : "text-gray-500 dark:text-gray-400"
            }`}
          >
            <Menu className="w-5 h-5 shrink-0" />
            <span className="truncate max-w-full">{t.nav.more}</span>
          </button>
        </div>
      </nav>

      {/* Search Sheet / Modal */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={closeSheet}
          >
            <motion.div
              initial={{ y: 40, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 30, opacity: 0, scale: 0.98 }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="w-full sm:max-w-lg bg-white dark:bg-[#161B22] border border-gray-200/80 dark:border-[#262C36] rounded-t-3xl sm:rounded-3xl shadow-2xl p-4 sm:p-5 max-h-[85vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full mx-auto mb-3 sm:hidden" />
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-bold text-base text-gray-900 dark:text-white">
                  {t.sheets.searchTitle}
                </h2>
                <button
                  type="button"
                  onClick={closeSheet}
                  className="w-9 h-9 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                  aria-label="Close search"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="relative mb-3">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.sheets.searchPlaceholder}
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-gray-200 dark:border-[#262C36] bg-gray-50 dark:bg-[#0E1116] text-sm focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/30 focus:border-[#C81E1E]"
                />
              </div>
              <div className="overflow-y-auto divide-y divide-gray-100 dark:divide-white/5">
                {searchResults.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400 py-8 text-center">
                    {t.sheets.searchEmpty}
                  </p>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        closeSheet();
                        setSearchStory(item);
                      }}
                      className="w-full text-left py-3 flex items-start justify-between gap-3 hover:bg-gray-50 dark:hover:bg-white/5 px-2.5 rounded-xl transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-semibold text-[#C81E1E] dark:text-red-400">
                          <span>{TEHSIL_LABELS[lang][item.tehsil]}</span>
                          <span className="text-gray-300 dark:text-gray-600">
                            •
                          </span>
                          <span className="text-gray-500 dark:text-gray-400">
                            {item.source} · {item.publishedAt}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 line-clamp-2 mt-0.5">
                          {item.title}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400 shrink-0 mt-1" />
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Emergency SOS Bottom Sheet */}
      <AnimatePresence>
        {emergencyOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={closeSheet}
          >
            <motion.div
              initial={{ y: 40, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 30, opacity: 0, scale: 0.98 }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="w-full sm:max-w-md bg-white dark:bg-[#161B22] border border-gray-200/80 dark:border-[#262C36] rounded-t-3xl sm:rounded-3xl shadow-2xl p-4 sm:p-5 max-h-[85vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full mx-auto mb-3 sm:hidden" />
              <div className="flex items-center justify-between mb-3.5">
                <div>
                  <h2 className="font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
                    <PhoneCall className="w-4 h-4 text-[#C81E1E] dark:text-red-400" />
                    {t.sheets.sosTitle}
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {t.sheets.sosSubtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeSheet}
                  className="w-9 h-9 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                  aria-label="Close emergency drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-2.5">
                {localizedContacts.map((c) => (
                  <a
                    key={c.name}
                    href={`tel:${c.phone}`}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-gray-200/80 dark:border-[#262C36] hover:border-[#C81E1E]/40 hover:bg-rose-50/40 dark:hover:bg-rose-500/10 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 dark:text-white">
                        {c.name}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        {c.note}
                      </p>
                    </div>
                    <span className="px-3.5 py-1.5 rounded-xl bg-[#C81E1E] text-white text-xs font-bold shrink-0 shadow-xs">
                      {t.sheets.callBtn} {c.phone}
                    </span>
                  </a>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile & Tablet "More" Bottom Sheet */}
      <AnimatePresence>
        {moreOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center lg:hidden"
            onClick={closeSheet}
          >
            <motion.div
              initial={{ y: 60, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 60, opacity: 0 }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="w-full bg-white dark:bg-[#161B22] border-t border-gray-200/80 dark:border-[#262C36] rounded-t-3xl p-4 pb-safe shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full mx-auto mb-3" />
              <div className="flex items-center justify-between mb-3">
                <span className="font-bold text-base text-gray-900 dark:text-white">
                  {t.sheets.menuTitle}
                </span>
                <button
                  type="button"
                  onClick={closeSheet}
                  className="w-9 h-9 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 flex items-center justify-center"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-2">
                <Link
                  href="/saved"
                  onClick={closeSheet}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10"
                >
                  <span className="flex items-center gap-3 text-sm font-semibold">
                    <Bookmark className="w-4 h-4 text-[#C81E1E] dark:text-red-400" />
                    {t.sheets.savedArticles}
                    {savedStories.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#C81E1E]/10 text-[#C81E1E] dark:text-red-300 text-xs font-bold">
                        {savedStories.length}
                      </span>
                    )}
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </Link>
                <Link
                  href="/about"
                  onClick={closeSheet}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10"
                >
                  <span className="flex items-center gap-3 text-sm font-semibold">
                    <Info className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    {t.footer.editorialPolicy}
                  </span>
                  <ChevronRight className="w-4 h-4 text-gray-400" />
                </Link>
                <button
                  type="button"
                  onClick={() => openSheet("emergency")}
                  className="w-full flex items-center justify-between p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-[#C81E1E] dark:text-rose-300 cursor-pointer"
                >
                  <span className="flex items-center gap-3 text-sm font-bold">
                    <PhoneCall className="w-4 h-4" />
                    {t.sheets.emergencyNumbers}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Floating Back-to-Top Button */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 16, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.9 }}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.92 }}
            transition={{ type: "spring", stiffness: 400, damping: 28 }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label={lang === "hi" ? "ऊपर जाएं" : "Back to top"}
            title={lang === "hi" ? "ऊपर जाएं" : "Back to top"}
            className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-30 w-10 h-10 rounded-full bg-gray-900/90 dark:bg-[#222834]/95 hover:bg-[#C81E1E] dark:hover:bg-[#C81E1E] text-white border border-white/15 shadow-lg backdrop-blur-md flex items-center justify-center cursor-pointer transition-colors"
          >
            <ArrowUp className="w-4 h-4" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* In-App Story Reader for Search Results */}
      <LiveStoryReaderModal
        article={searchStory}
        onClose={() => setSearchStory(null)}
      />
    </div>
  );
}
