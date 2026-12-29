"use client";

import { motion, useScroll, useSpring } from "motion/react";

/**
 * Broadcast-style LIVE dot with subtle radar ping ring.
 */
export function LiveDot({
  color = "emerald",
  size = "sm",
}: {
  color?: "emerald" | "white" | "crimson";
  size?: "sm" | "md";
}) {
  const palette =
    color === "white"
      ? { ring: "bg-white/75", core: "bg-white" }
      : color === "crimson"
      ? { ring: "bg-[#C81E1E]/75", core: "bg-[#C81E1E]" }
      : { ring: "bg-emerald-400/75", core: "bg-emerald-400" };

  const dim = size === "md" ? "w-2 h-2" : "w-1.5 h-1.5";

  return (
    <span className={`relative inline-flex ${dim} shrink-0`} aria-hidden="true">
      <span
        className={`animate-live-radar absolute inline-flex h-full w-full rounded-full ${palette.ring}`}
      />
      <span
        className={`relative inline-flex rounded-full ${dim} ${palette.core}`}
      />
    </span>
  );
}

/**
 * Animated 3-bar sound equalizer for active Audio News (TTS) buttons.
 */
export function AudioWaveBars({
  className = "text-white",
}: {
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-end gap-[2px] h-3.5 ${className}`}
      aria-hidden="true"
    >
      <span className="w-[2.5px] h-full rounded-full bg-current animate-eq-1" />
      <span className="w-[2.5px] h-full rounded-full bg-current animate-eq-2" />
      <span className="w-[2.5px] h-full rounded-full bg-current animate-eq-3" />
    </span>
  );
}

/**
 * Top fixed editorial reading progress bar driven by page scroll.
 */
export function ReadingProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      style={{ scaleX }}
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#C81E1E] via-red-500 to-amber-500 origin-left z-50 pointer-events-none"
    />
  );
}
