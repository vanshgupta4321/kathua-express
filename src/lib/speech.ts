"use client";

import type { AppLang } from "@/lib/preferences";

function hasDevanagari(text: string): boolean {
  return /[\u0900-\u097F]/.test(text);
}

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: "hi-IN" | "en-IN"
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;

  if (targetLang === "hi-IN") {
    // Prefer exact hi-IN native Hindi voices (Google हिन्दी, Microsoft Swara/Madhur, Lekha)
    return (
      voices.find(
        (v) =>
          v.lang.toLowerCase() === "hi-in" &&
          /google|swara|madhur|lekha|kalpana|hemant/i.test(v.name)
      ) ??
      voices.find((v) => v.lang.toLowerCase() === "hi-in") ??
      voices.find((v) => v.lang.toLowerCase().startsWith("hi")) ??
      voices.find((v) => /hindi|हिन्दी/i.test(v.name)) ??
      null
    );
  }

  // Prefer Indian English voice when speaking English news
  return (
    voices.find(
      (v) =>
        v.lang.toLowerCase() === "en-in" &&
        /google|neerja|prabhat|rishi|heera/i.test(v.name)
    ) ??
    voices.find((v) => v.lang.toLowerCase() === "en-in") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ??
    null
  );
}

export function stopSpeaking(): void {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakArticleText(
  text: string,
  preferredAppLang: AppLang,
  callbacks?: { onEnd?: () => void; onError?: () => void }
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    callbacks?.onError?.();
    return;
  }

  const synth = window.speechSynthesis;
  synth.cancel();

  // Detect script: if text actually contains Devanagari OR user is in Hindi mode with Hindi text, use hi-IN
  const isHindiText = hasDevanagari(text);
  const targetLang: "hi-IN" | "en-IN" =
    isHindiText || preferredAppLang === "hi" ? "hi-IN" : "en-IN";

  const startUtterance = () => {
    const voices = synth.getVoices();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLang;
    utterance.rate = targetLang === "hi-IN" ? 0.94 : 0.98;

    const chosen = pickBestVoice(voices, targetLang);
    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang;
    }

    utterance.onend = () => callbacks?.onEnd?.();
    utterance.onerror = () => callbacks?.onError?.();
    synth.speak(utterance);
  };

  // Chrome/Edge load voices asynchronously on first call
  if (synth.getVoices().length === 0) {
    const handleVoicesChanged = () => {
      synth.removeEventListener("voiceschanged", handleVoicesChanged);
      startUtterance();
    };
    synth.addEventListener("voiceschanged", handleVoicesChanged);
    // Fallback timeout in case voiceschanged never fires
    setTimeout(() => {
      synth.removeEventListener("voiceschanged", handleVoicesChanged);
      if (!synth.speaking) startUtterance();
    }, 350);
  } else {
    startUtterance();
  }
}
