"use client";

import { useSyncExternalStore } from "react";
import type { Tehsil } from "@/lib/kathua-data";
import type { LiveFeedArticle } from "@/lib/live-feeds";

const THEME_KEY = "kathua_express_theme";
const THEME_EVENT = "kathua-theme-updated";

const TEHSIL_KEY = "kathua_express_tehsil";
const TEHSIL_EVENT = "kathua-tehsil-updated";

const SAVED_KEY = "kathua_express_saved_slugs";
const SAVED_EVENT = "kathua-saved-updated";
const EMPTY_SLUGS: string[] = [];

const LANG_KEY = "kathua_express_lang";
const LANG_EVENT = "kathua-lang-updated";

const OFFICIAL_POSTS_KEY = "kathua_express_official_posts";
const OFFICIAL_POSTS_EVENT = "kathua-official-posts-updated";
const EMPTY_POSTS: LiveFeedArticle[] = [];

const SAVED_STORIES_KEY = "kathua_express_saved_stories_v2";
const SAVED_STORIES_EVENT = "kathua-saved-stories-updated";
const EMPTY_SAVED_STORIES: LiveFeedArticle[] = [];

export type ThemeMode = "light" | "dark";
export type AppLang = "en" | "hi";

// --- Language Store (EN / Hindi) ---
function getLangSnapshot(): AppLang {
  try {
    const raw = localStorage.getItem(LANG_KEY);
    return raw === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
}

function getLangServerSnapshot(): AppLang {
  return "en";
}

function subscribeLang(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(LANG_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(LANG_EVENT, callback);
  };
}

export function useLanguage() {
  const lang = useSyncExternalStore(
    subscribeLang,
    getLangSnapshot,
    getLangServerSnapshot
  );

  const setLang = (next: AppLang) => {
    try {
      localStorage.setItem(LANG_KEY, next);
      document.documentElement.lang = next;
      window.dispatchEvent(new Event(LANG_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  const toggleLang = () => setLang(lang === "en" ? "hi" : "en");

  return { lang, setLang, toggleLang };
}

// --- Theme Store ---
function getThemeSnapshot(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "dark" || stored === "light") return stored;
    return document.documentElement.classList.contains("dark")
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}

function getThemeServerSnapshot(): ThemeMode {
  return "light";
}

function subscribeTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(THEME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(THEME_EVENT, callback);
  };
}

export function useTheme() {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot
  );

  const setTheme = (next: ThemeMode) => {
    try {
      localStorage.setItem(THEME_KEY, next);
      document.documentElement.classList.toggle("dark", next === "dark");
      window.dispatchEvent(new Event(THEME_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");

  return { theme, setTheme, toggleTheme };
}

// --- Saved Tehsil Preference Store ---
const VALID_TEHSILS: readonly string[] = [
  "All",
  "Kathua City",
  "Lakhanpur",
  "Hiranagar",
  "Billawar",
  "Basohli",
  "Bani",
  "Nagri",
];

function getTehsilSnapshot(): Tehsil {
  try {
    const raw = localStorage.getItem(TEHSIL_KEY);
    if (raw && VALID_TEHSILS.includes(raw)) return raw as Tehsil;
    return "All";
  } catch {
    return "All";
  }
}

function getTehsilServerSnapshot(): Tehsil {
  return "All";
}

function subscribeTehsil(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(TEHSIL_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(TEHSIL_EVENT, callback);
  };
}

export function usePreferredTehsil() {
  const preferredTehsil = useSyncExternalStore(
    subscribeTehsil,
    getTehsilSnapshot,
    getTehsilServerSnapshot
  );

  const setPreferredTehsil = (tehsil: Tehsil) => {
    try {
      localStorage.setItem(TEHSIL_KEY, tehsil);
      window.dispatchEvent(new Event(TEHSIL_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  return { preferredTehsil, setPreferredTehsil };
}

// --- Saved Articles Store ---
let cachedRaw: string | null = null;
let cachedParsed: string[] = EMPTY_SLUGS;

function getSavedSnapshot(): string[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      if (!raw) {
        cachedParsed = EMPTY_SLUGS;
      } else {
        const parsed = JSON.parse(raw);
        cachedParsed = Array.isArray(parsed) ? parsed : EMPTY_SLUGS;
      }
    }
    return cachedParsed;
  } catch {
    return EMPTY_SLUGS;
  }
}

function getSavedServerSnapshot(): string[] {
  return EMPTY_SLUGS;
}

function subscribeSaved(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SAVED_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SAVED_EVENT, callback);
  };
}

export function useSavedSlugs() {
  const savedSlugs = useSyncExternalStore(
    subscribeSaved,
    getSavedSnapshot,
    getSavedServerSnapshot
  );

  const toggleSave = (slug: string) => {
    const current = getSavedSnapshot();
    const next = current.includes(slug)
      ? current.filter((s) => s !== slug)
      : [slug, ...current];
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(SAVED_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  return { savedSlugs, toggleSave };
}

// --- DIPR / PIB Local Official Posts Store (No DB needed yet) ---
let cachedPostsRaw: string | null = null;
let cachedPostsParsed: LiveFeedArticle[] = EMPTY_POSTS;

function getOfficialPostsSnapshot(): LiveFeedArticle[] {
  try {
    const raw = localStorage.getItem(OFFICIAL_POSTS_KEY);
    if (raw !== cachedPostsRaw) {
      cachedPostsRaw = raw;
      if (!raw) {
        cachedPostsParsed = EMPTY_POSTS;
      } else {
        const parsed = JSON.parse(raw);
        cachedPostsParsed = Array.isArray(parsed) ? parsed : EMPTY_POSTS;
      }
    }
    return cachedPostsParsed;
  } catch {
    return EMPTY_POSTS;
  }
}

function getOfficialPostsServerSnapshot(): LiveFeedArticle[] {
  return EMPTY_POSTS;
}

function subscribeOfficialPosts(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(OFFICIAL_POSTS_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(OFFICIAL_POSTS_EVENT, callback);
  };
}

export function useOfficialPosts() {
  const posts = useSyncExternalStore(
    subscribeOfficialPosts,
    getOfficialPostsSnapshot,
    getOfficialPostsServerSnapshot
  );

  const addPost = (post: LiveFeedArticle) => {
    const current = getOfficialPostsSnapshot();
    const next = [post, ...current].slice(0, 20);
    try {
      localStorage.setItem(OFFICIAL_POSTS_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(OFFICIAL_POSTS_EVENT));
    } catch {
      // Ignore storage quota errors
    }
  };

  const removePost = (id: string) => {
    const current = getOfficialPostsSnapshot();
    const next = current.filter((p) => p.id !== id);
    try {
      localStorage.setItem(OFFICIAL_POSTS_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(OFFICIAL_POSTS_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  return { posts, addPost, removePost };
}

// --- Saved Live Stories Store ---
let cachedStoriesRaw: string | null = null;
let cachedStoriesParsed: LiveFeedArticle[] = EMPTY_SAVED_STORIES;

function getSavedStoriesSnapshot(): LiveFeedArticle[] {
  try {
    const raw = localStorage.getItem(SAVED_STORIES_KEY);
    if (raw !== cachedStoriesRaw) {
      cachedStoriesRaw = raw;
      if (!raw) {
        cachedStoriesParsed = EMPTY_SAVED_STORIES;
      } else {
        const parsed = JSON.parse(raw);
        cachedStoriesParsed = Array.isArray(parsed)
          ? parsed
          : EMPTY_SAVED_STORIES;
      }
    }
    return cachedStoriesParsed;
  } catch {
    return EMPTY_SAVED_STORIES;
  }
}

function getSavedStoriesServerSnapshot(): LiveFeedArticle[] {
  return EMPTY_SAVED_STORIES;
}

function subscribeSavedStories(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SAVED_STORIES_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SAVED_STORIES_EVENT, callback);
  };
}

export function useSavedStories() {
  const savedStories = useSyncExternalStore(
    subscribeSavedStories,
    getSavedStoriesSnapshot,
    getSavedStoriesServerSnapshot
  );

  const isStorySaved = (id: string) =>
    savedStories.some((story) => story.id === id);

  const toggleSaveStory = (story: LiveFeedArticle) => {
    const current = getSavedStoriesSnapshot();
    const exists = current.some((s) => s.id === story.id);
    const next = exists
      ? current.filter((s) => s.id !== story.id)
      : [story, ...current].slice(0, 30);
    try {
      localStorage.setItem(SAVED_STORIES_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(SAVED_STORIES_EVENT));
    } catch {
      // Ignore storage errors
    }
  };

  return { savedStories, isStorySaved, toggleSaveStory };
}
