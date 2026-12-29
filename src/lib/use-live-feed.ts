"use client";

import { useCallback, useEffect, useState } from "react";
import type { LiveFeedPayload } from "@/lib/live-feeds";

export const LIVE_FEED_REFRESH_MS = 30 * 60 * 1000;

let memoryCache: LiveFeedPayload | null = null;
let memoryCacheAt = 0;
let inflightPromise: Promise<LiveFeedPayload | null> | null = null;
const listeners = new Set<(payload: LiveFeedPayload) => void>();

function isCacheFresh(): boolean {
  return (
    Boolean(memoryCache) && Date.now() - memoryCacheAt < LIVE_FEED_REFRESH_MS
  );
}

async function fetchFeed(force = false): Promise<LiveFeedPayload | null> {
  if (!force && isCacheFresh()) return memoryCache;
  if (!force && inflightPromise) return inflightPromise;

  const url = force ? `/api/live-feed?refresh=${Date.now()}` : "/api/live-feed";
  const req = fetch(url, {
    cache: "no-store",
  })
    .then((res) => (res.ok ? (res.json() as Promise<LiveFeedPayload>) : null))
    .then((data) => {
      if (data) {
        memoryCache = data;
        memoryCacheAt = Date.now();
        for (const listener of listeners) {
          listener(data);
        }
      }
      return data;
    })
    .catch(() => null)
    .finally(() => {
      inflightPromise = null;
    });

  inflightPromise = req;
  return req;
}

export function useLiveFeed() {
  const [data, setData] = useState<LiveFeedPayload | null>(memoryCache);
  const [loading, setLoading] = useState<boolean>(!memoryCache);

  useEffect(() => {
    let active = true;
    const onPayload = (payload: LiveFeedPayload) => {
      if (active) {
        setData(payload);
        setLoading(false);
      }
    };
    listeners.add(onPayload);

    if (!isCacheFresh()) {
      fetchFeed(Boolean(memoryCache)).then((payload) => {
        if (!active) return;
        if (payload) setData(payload);
        setLoading(false);
      });
    }

    const timer = window.setInterval(() => {
      if (Date.now() - memoryCacheAt >= LIVE_FEED_REFRESH_MS - 5000) {
        void fetchFeed(true);
      }
    }, LIVE_FEED_REFRESH_MS);

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && !isCacheFresh()) {
        void fetchFeed(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      listeners.delete(onPayload);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    const payload = await fetchFeed(true);
    if (payload) setData(payload);
    setLoading(false);
  }, []);

  return { data, loading, refresh };
}
