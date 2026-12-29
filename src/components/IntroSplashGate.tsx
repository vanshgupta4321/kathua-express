"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { BroadcastIntro } from "@/components/BroadcastIntro";

const SESSION_KEY = "ke_intro_seen";

const emptySubscribe = () => () => {};

function getClientSnapshot(): boolean {
  try {
    if (sessionStorage.getItem(SESSION_KEY) === "1") return false;
  } catch {
    // ignore storage errors
  }
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return false;
  }
  return true;
}

export default function IntroSplashGate() {
  const shouldLaunch = useSyncExternalStore(emptySubscribe, getClientSnapshot, () => false);
  const [phase, setPhase] = useState<"playing" | "exiting" | "done">("playing");

  const active = (shouldLaunch || phase === "exiting") && phase !== "done";

  useEffect(() => {
    const clearPending = () => document.documentElement.classList.remove("ke-intro-pending");
    if (!active) {
      clearPending();
      return;
    }

    document.body.style.overflow = "hidden";
    // Drop the anti-flash cover once the full-screen intro overlay has painted
    const raf = requestAnimationFrame(clearPending);

    return () => {
      cancelAnimationFrame(raf);
      clearPending();
      document.body.style.overflow = "";
    };
  }, [active]);

  const handleComplete = useCallback(() => {
    try {
      sessionStorage.setItem(SESSION_KEY, "1");
    } catch {
      // ignore storage quota / privacy errors
    }
    setPhase("exiting");
    document.body.style.overflow = "";
    window.setTimeout(() => {
      setPhase("done");
    }, 560);
  }, []);

  if (!active) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="The Kathua Express intro"
      className={`fixed inset-0 z-[100] bg-[#04050a] transition-all duration-500 ease-out ${
        phase === "exiting"
          ? "opacity-0 scale-[1.035] pointer-events-none"
          : "opacity-100 scale-100"
      }`}
    >
      <BroadcastIntro mode="splash" onComplete={handleComplete} />
    </div>
  );
}
