"use client";

import Image from "next/image";
import { ArrowUpRight, Mic } from "lucide-react";
import { useLanguage } from "@/lib/preferences";

const WHATSAPP_NUMBER = "919858123453";
const POSTER_SRC = "/images/rj-rajesh-podcast-poster.jpg";

export default function PodcastPromoCard() {
  const { lang } = useLanguage();
  const isHi = lang === "hi";

  const copy = isHi
    ? {
        eyebrow: "फीचर्ड पॉडकास्ट",
        badge: "आवेदन खुले",
        title: "हमारे अगले पॉडकास्ट गेस्ट बनें",
        show: "RJ Rajesh Podcast",
        subtitle: "अपनी कहानी और विचार साझा करें — WhatsApp पर आवेदन करें।",
        cta: "Apply Now",
        alt: "RJ Rajesh Podcast — Be Our Next Podcast Guest",
        waText:
          "नमस्ते! मैं RJ Rajesh Podcast में गेस्ट के रूप में शामिल होने के लिए आवेदन करना चाहता/चाहती हूँ। कृपया आगे की प्रक्रिया और उपलब्ध समय की जानकारी साझा करें। धन्यवाद!",
      }
    : {
        eyebrow: "FEATURED PODCAST",
        badge: "APPLY OPEN",
        title: "Be Our Next Guest",
        show: "RJ Rajesh Podcast",
        subtitle: "Share your journey & ideas directly on WhatsApp.",
        cta: "Apply Now",
        alt: "RJ Rajesh Podcast — Be Our Next Podcast Guest",
        waText:
          "Hello! I would like to apply to be a featured guest on the RJ Rajesh Podcast. Please share the upcoming schedule and next steps. Thank you!",
      };

  const applyHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    copy.waText
  )}`;

  return (
    <section
      aria-label={`${copy.title} — ${copy.show}`}
      className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] shadow-2xs hover:shadow-md transition-shadow overflow-hidden"
    >
      <a
        href={applyHref}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex items-center gap-3.5 sm:gap-4 p-3 sm:p-3.5 hover:bg-gray-50/70 dark:hover:bg-white/[0.03] transition"
      >
        <div className="relative w-[114px] min-[390px]:w-[124px] sm:w-[138px] lg:w-[126px] xl:w-[136px] aspect-[9/16] rounded-2xl overflow-hidden bg-[#0B0D12] shrink-0 ring-1 ring-black/10 dark:ring-white/10 shadow-sm">
          <Image
            src={POSTER_SRC}
            alt={copy.alt}
            fill
            sizes="(max-width: 640px) 124px, 138px"
            className="object-cover object-center group-hover:scale-[1.03] transition-transform duration-500 ease-out"
          />
        </div>

        <div className="min-w-0 flex-1 space-y-2 py-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-red-400">
              <Mic className="w-3 h-3 shrink-0" />
              {copy.eyebrow}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 border border-amber-200/80 dark:border-amber-500/25 text-amber-800 dark:text-amber-300 text-[9px] font-extrabold tracking-wide shrink-0">
              {copy.badge}
            </span>
          </div>

          <div>
            <h2 className="font-serif font-extrabold text-base sm:text-lg lg:text-base leading-snug text-gray-900 dark:text-white group-hover:text-[#C81E1E] dark:group-hover:text-red-400 transition">
              {copy.title}
            </h2>
            <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 mt-0.5">
              {copy.show}
            </p>
          </div>

          <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed line-clamp-2">
            {copy.subtitle}
          </p>

          <span className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[#C81E1E] group-hover:bg-[#991B1B] text-white text-xs font-bold transition shadow-xs">
            {copy.cta}
            <ArrowUpRight className="w-3.5 h-3.5" />
          </span>
        </div>
      </a>
    </section>
  );
}
