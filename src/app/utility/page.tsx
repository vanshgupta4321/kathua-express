"use client";

import {
  CloudSun,
  PhoneCall,
  ShieldCheck,
  TrafficCone,
  Zap,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { useLanguage } from "@/lib/preferences";
import { useLiveFeed } from "@/lib/use-live-feed";
import { usePublicSiteData, usePublicUtilities } from "@/lib/use-public-db";
import { UI_COPY } from "@/lib/i18n";
import {
  getLocalizedContacts,
  getLocalizedFactChecks,
  getLocalizedPowerAlerts,
  getLocalizedStatusBadge,
  getLocalizedUtilities,
} from "@/lib/localized-data";

export default function UtilityPage() {
  const { lang } = useLanguage();
  const t = UI_COPY[lang].utility;
  const { data: liveData } = useLiveFeed();
  const utilities = usePublicUtilities(getLocalizedUtilities(lang), lang);
  const { powerAlerts, contacts } = usePublicSiteData(lang, {
    factChecks: getLocalizedFactChecks(lang),
    powerAlerts: getLocalizedPowerAlerts(lang),
    contacts: getLocalizedContacts(lang),
  });

  const weather = liveData?.weather ?? {
    kathuaC: 15,
    baniC: 8,
    basohliC: 12,
    billawarC: 13,
    condition: lang === "hi" ? "साफ़ आसमान" : "Clear Sky",
    updatedAt: lang === "hi" ? "लाइव" : "Live",
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-red-400">
                {t.eyebrow}
              </span>
              <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-gray-900 dark:text-white mt-1">
                {t.title}
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {t.subtitle}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-500/25 text-xs font-bold">
              <ShieldCheck className="w-4 h-4" />
              {t.verifiedBadge}
            </span>
          </div>
        </header>

        {/* Live Road & Civic Status */}
        <section className="space-y-3">
          <h2 className="font-bold text-base sm:text-lg text-gray-900 dark:text-white flex items-center gap-2">
            <TrafficCone className="w-5 h-5 text-[#C81E1E] dark:text-red-400" />
            {t.highwaysHeading}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {utilities.map((item) => {
              const badge =
                item.status === "Clear"
                  ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                  : item.status === "Caution"
                  ? "bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300"
                  : "bg-rose-100 dark:bg-rose-500/20 text-rose-800 dark:text-rose-300";

              const detail =
                item.id === "weather"
                  ? `${weather.kathuaC}°C ${lang === "hi" ? "कठुआ" : "Kathua"} · ${weather.baniC}°C ${lang === "hi" ? "बनी" : "Bani"} · ${weather.condition}`
                  : item.detail;

              return (
                <div
                  key={item.id}
                  className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] p-4 sm:p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                        {item.area}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${badge}`}
                      >
                        {getLocalizedStatusBadge(item.status, lang)}
                      </span>
                    </div>
                    <h3 className="font-bold text-base text-gray-900 dark:text-white mt-1.5">
                      {item.label}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 leading-relaxed">
                      {detail}
                    </p>
                  </div>
                  <p className="text-[11px] text-gray-600 dark:text-gray-400 font-medium mt-3 pt-2 border-t border-gray-100 dark:border-white/5">
                    {t.updatedPrefix}{" "}
                    {item.id === "weather" ? weather.updatedAt : item.updatedAt}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Power Cut Schedule & Live Tehsil Weather */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-5 space-y-3 min-w-0">
            <h2 className="font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              {t.powerHeading}
            </h2>
            <div className="space-y-3">
              {powerAlerts.map((p) => (
                <div
                  key={p.feeder}
                  className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/20"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-300">
                      {p.feeder}
                    </span>
                    <span className="text-xs font-extrabold text-amber-800 dark:text-amber-200 bg-white dark:bg-[#161B22] px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-500/30">
                      {p.timing}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-gray-900 dark:text-white mt-1.5">
                    {t.affectedAreas} {p.areas}
                  </p>
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                    {t.reason} {p.reason}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="lg:col-span-5 bg-gradient-to-br from-sky-900 to-sky-700 text-white rounded-3xl p-6 flex flex-col justify-between shadow-sm min-w-0">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-200">
                <CloudSun className="w-4 h-4" />
                {t.weatherEyebrow}
              </span>
              <h2 className="font-serif font-bold text-3xl mt-2">
                {weather.kathuaC}°C {t.kathuaPlains}
              </h2>
              <p className="text-sm text-sky-100 mt-1.5 leading-relaxed">
                {weather.condition} · {t.weatherNote}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2.5 mt-5 pt-4 border-t border-white/15 text-center">
              <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3">
                <p className="text-[11px] text-sky-200">
                  {lang === "hi" ? "बनी" : "Bani"}
                </p>
                <p className="font-bold text-base">{weather.baniC}°C</p>
              </div>
              <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3">
                <p className="text-[11px] text-sky-200">
                  {lang === "hi" ? "बसोहली" : "Basohli"}
                </p>
                <p className="font-bold text-base">{weather.basohliC}°C</p>
              </div>
              <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3">
                <p className="text-[11px] text-sky-200">
                  {lang === "hi" ? "बिलावर" : "Billawar"}
                </p>
                <p className="font-bold text-base">{weather.billawarC}°C</p>
              </div>
            </div>
          </section>
        </div>

        {/* 1-Tap Emergency Directory */}
        <section className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-bold text-base sm:text-lg text-gray-900 dark:text-white flex items-center gap-2">
              <PhoneCall className="w-5 h-5 text-[#C81E1E] dark:text-red-400" />
              {t.helplineHeading}
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-0.5">
              {t.helplineSubtitle}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {contacts.map((c) => (
              <a
                key={c.name}
                href={`tel:${c.phone}`}
                className="p-4 rounded-2xl border border-gray-200/80 dark:border-[#262C36] hover:border-[#C81E1E]/50 hover:bg-rose-50/40 dark:hover:bg-rose-500/10 transition flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                    {c.department}
                  </p>
                  <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                    {c.name}
                  </p>
                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                    {c.note}
                  </p>
                </div>
                <span className="px-3.5 py-2 rounded-xl bg-[#C81E1E] text-white text-xs font-extrabold shrink-0">
                  {c.phone}
                </span>
              </a>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
