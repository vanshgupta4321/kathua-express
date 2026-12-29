"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, Share2 } from "lucide-react";

const noopSubscribe = () => () => {};
const getClientCanShare = () =>
  typeof navigator !== "undefined" && typeof navigator.share === "function";
const getServerCanShare = () => false;

interface ArticleShareBarProps {
  title: string;
  excerpt?: string;
  canonicalUrl: string;
  compact?: boolean;
}

export default function ArticleShareBar({
  title,
  excerpt,
  canonicalUrl,
  compact = false,
}: ArticleShareBarProps) {
  const [copied, setCopied] = useState(false);
  const canNativeShare = useSyncExternalStore(
    noopSubscribe,
    getClientCanShare,
    getServerCanShare
  );

  const shareText = excerpt
    ? `${title}\n\n${excerpt.slice(0, 160)}\n\nRead on The Kathua Express:`
    : `${title}\n\nRead on The Kathua Express:`;

  const waHref = `https://wa.me/?text=${encodeURIComponent(
    `${shareText} ${canonicalUrl}`
  )}`;
  const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    canonicalUrl
  )}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleNativeShare = async () => {
    try {
      await navigator.share({
        title,
        text: excerpt ? excerpt.slice(0, 160) : title,
        url: canonicalUrl,
      });
    } catch {
      // User cancelled share sheet
    }
  };

  const pad = compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-xs sm:text-sm";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1.5 ${pad} rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition shadow-xs`}
      >
        <Share2 className="w-3.5 h-3.5" />
        WhatsApp
      </a>

      <a
        href={fbHref}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1.5 ${pad} rounded-full bg-[#1877F2] hover:bg-[#1465D0] text-white font-bold transition shadow-xs`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="w-3.5 h-3.5"
          aria-hidden="true"
        >
          <path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V21h3.3z" />
        </svg>
        Facebook
      </a>

      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex items-center gap-1.5 ${pad} rounded-full bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/15 text-gray-800 dark:text-gray-200 font-semibold transition cursor-pointer`}
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Copied
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5" />
            Copy Link
          </>
        )}
      </button>

      {canNativeShare && (
        <button
          type="button"
          onClick={handleNativeShare}
          className={`inline-flex items-center gap-1.5 ${pad} rounded-full border border-gray-200 dark:border-white/15 bg-white dark:bg-[#161B22] hover:bg-gray-50 dark:hover:bg-white/10 text-gray-800 dark:text-gray-200 font-semibold transition cursor-pointer`}
        >
          <Share2 className="w-3.5 h-3.5" />
          Share
        </button>
      )}
    </div>
  );
}
