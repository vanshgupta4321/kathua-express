"use client";

import Image from "next/image";
import { useEffect } from "react";
import { ArrowUpRight, MessageCircle } from "lucide-react";

const WHATSAPP_URL =
  "https://wa.me/919858123453?text=" +
  encodeURIComponent(
    "Hello! I would like to apply to be a featured guest on the RJ Rajesh Podcast. Please share the upcoming schedule and next steps. Thank you!"
  );

export default function PodcastDirectRedirect() {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      window.location.href = WHATSAPP_URL;
    }, 300);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <main className="min-h-dvh w-full bg-[#090B0F] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-xs bg-[#11151D] border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
        <div className="relative aspect-[9/16] max-h-[68dvh] w-full bg-[#0B0D12]">
          <Image
            src="/images/rj-rajesh-podcast-poster.jpg"
            alt="RJ Rajesh Podcast — Apply to be our next guest"
            fill
            priority
            sizes="(max-width: 640px) 100vw, 320px"
            className="object-contain"
          />
        </div>

        <div className="p-5 space-y-3 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
            RJ Rajesh Podcast
          </p>

          <a
            href={WHATSAPP_URL}
            className="w-full py-3.5 px-5 rounded-full bg-[#25D366] hover:bg-[#1FB857] text-gray-950 font-extrabold text-sm shadow-lg inline-flex items-center justify-center gap-2 transition"
          >
            <MessageCircle className="w-5 h-5" />
            Apply Now on WhatsApp
            <ArrowUpRight className="w-4 h-4" />
          </a>

          <p className="text-[11px] text-gray-400">
            Redirecting to WhatsApp (+91 98581 23453)…
          </p>
        </div>
      </div>
    </main>
  );
}
