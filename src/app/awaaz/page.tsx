"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Expand,
  MapPin,
  Megaphone,
  ShieldAlert,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { TEHSILS, type CitizenIssue, type Tehsil } from "@/lib/kathua-data";
import { useLanguage } from "@/lib/preferences";
import { usePublicIssues } from "@/lib/use-public-db";
import { TEHSIL_LABELS, UI_COPY } from "@/lib/i18n";
import {
  getLocalizedIssues,
  getLocalizedIssueStatus,
} from "@/lib/localized-data";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

async function compressAwaazImage(file: File): Promise<File> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    const objUrl = URL.createObjectURL(file);
    el.onload = () => {
      URL.revokeObjectURL(objUrl);
      resolve(el);
    };
    el.onerror = (err) => {
      URL.revokeObjectURL(objUrl);
      reject(err);
    };
    el.src = objUrl;
  });

  const maxWidth = 1200;
  const scale = Math.min(1, maxWidth / img.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/webp", 0.78)
  );
  if (!blob || blob.size >= file.size) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, ".webp"), {
    type: "image/webp",
  });
}

export default function AwaazKathuaPage() {
  const { lang } = useLanguage();
  const t = UI_COPY[lang].awaaz;

  const [filterTehsil, setFilterTehsil] = useState<Tehsil>("All");
  const [title, setTitle] = useState("");
  const [tehsil, setTehsil] = useState<Exclude<Tehsil, "All">>("Kathua City");
  const [category, setCategory] = useState("Roads");
  const [location, setLocation] = useState("");
  const [summary, setSummary] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    title: string;
    location: string;
  } | null>(null);
  const [website, setWebsite] = useState(""); // honeypot
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);
  const { dbConfigured, dbIssues } = usePublicIssues(lang);

  const baseIssues = getLocalizedIssues(lang);
  const allIssues = dbConfigured ? dbIssues : baseIssues;
  const visibleIssues =
    filterTehsil === "All"
      ? allIssues
      : allIssues.filter((i) => i.tehsil === filterTehsil);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview(null);
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setPhotoError(t.invalidTypeError);
      setPhotoFile(null);
      setPhotoPreview(null);
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setPhotoError(t.maxSizeError);
      setPhotoFile(null);
      setPhotoPreview(null);
      e.target.value = "";
      return;
    }
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !location.trim() || !summary.trim()) return;
    setSubmitError(null);
    setSubmittedNotice(null);
    setSubmitting(true);
    try {
      let uploadedImageUrl: string | null = null;
      if (photoFile) {
        const optimized = await compressAwaazImage(photoFile).catch(
          () => photoFile
        );
        const formData = new FormData();
        formData.append("file", optimized);
        const uploadRes = await fetch("/api/awaaz/upload", {
          method: "POST",
          body: formData,
        });
        const uploadData = await uploadRes.json().catch(() => ({}));
        if (!uploadRes.ok || !uploadData?.url) {
          throw new Error(
            uploadData?.error ||
              (lang === "hi"
                ? "फोटो अपलोड नहीं हो सकी। कृपया 2 MB से कम की फोटो चुनें।"
                : "Could not upload photo. Please choose an image under 2 MB.")
          );
        }
        uploadedImageUrl = String(uploadData.url);
      }

      const res = await fetch("/api/awaaz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          tehsil,
          category,
          location: location.trim(),
          summary: summary.trim(),
          imageUrl: uploadedImageUrl,
          website,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Could not submit report.");
      }
      setSubmittedNotice(
        lang === "hi"
          ? `धन्यवाद! आपकी रिपोर्ट "${title.trim()}" न्यूज़ डेस्क को वेरिफिकेशन के लिए भेज दी गई है। एडमिन अप्रूवल के बाद यह यहाँ लाइव दिखेगी।`
          : `Thank you! Your report "${title.trim()}" has been sent to our newsroom for verification and will go live here once approved.`
      );
      setTitle("");
      setLocation("");
      setSummary("");
      setPhotoFile(null);
      setPhotoPreview(null);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Could not submit report."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadge = (status: CitizenIssue["status"]) => {
    switch (status) {
      case "Resolved":
        return "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30";
      case "Action Taken":
        return "bg-sky-100 dark:bg-sky-500/20 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30";
      case "Highlighted":
        return "bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-500/30";
      default:
        return "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30";
    }
  };

  const STATUS_STEPS: CitizenIssue["status"][] = [
    "Reported",
    "Highlighted",
    "Action Taken",
    "Resolved",
  ];

  const resolvedCount = allIssues.filter((i) => i.status === "Resolved").length;
  const activeCount = allIssues.length - resolvedCount;

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-5 sm:p-7 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#C81E1E] dark:text-red-400">
              {t.eyebrow}
            </span>
            <h1 className="font-serif font-extrabold text-2xl sm:text-3xl text-gray-900 dark:text-white mt-1">
              {t.title}
            </h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 max-w-2xl leading-relaxed">
              {t.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="px-3.5 py-2 rounded-2xl bg-gray-50 dark:bg-[#0E1116] border border-gray-200/80 dark:border-[#262C36] text-center min-w-[76px]">
              <p className="text-base font-extrabold text-gray-900 dark:text-white leading-none">
                {allIssues.length}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mt-1">
                {lang === "hi" ? "कुल" : "Tracked"}
              </p>
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/20 text-center min-w-[76px]">
              <p className="text-base font-extrabold text-amber-800 dark:text-amber-300 leading-none">
                {activeCount}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700/80 dark:text-amber-300/80 mt-1">
                {lang === "hi" ? "सक्रिय" : "Active"}
              </p>
            </div>
            <div className="px-3.5 py-2 rounded-2xl bg-emerald-50/80 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/20 text-center min-w-[76px]">
              <p className="text-base font-extrabold text-emerald-700 dark:text-emerald-300 leading-none">
                {resolvedCount}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700/80 dark:text-emerald-300/80 mt-1">
                {lang === "hi" ? "हल" : "Resolved"}
              </p>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Tracked Issues List */}
          <section className="lg:col-span-7 space-y-4 min-w-0">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {TEHSILS.map((itemTehsil) => (
                <button
                  key={itemTehsil}
                  type="button"
                  onClick={() => setFilterTehsil(itemTehsil)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0 transition ${
                    filterTehsil === itemTehsil
                      ? "bg-[#C81E1E] text-white shadow-xs"
                      : "bg-white dark:bg-[#161B22] border border-gray-200/80 dark:border-[#262C36] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5"
                  }`}
                >
                  {itemTehsil === "All"
                    ? t.allTehsils
                    : TEHSIL_LABELS[lang][itemTehsil]}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {visibleIssues.length === 0 ? (
                <div className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200/80 dark:border-[#262C36] p-8 text-center text-sm text-gray-600 dark:text-gray-400">
                  {t.emptyTehsil}
                </div>
              ) : (
                visibleIssues.map((issue) => {
                  const stepIndex = Math.max(
                    0,
                    STATUS_STEPS.indexOf(issue.status)
                  );
                  return (
                    <article
                      key={issue.id}
                      className="group bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] shadow-xs hover:shadow-md transition-shadow overflow-hidden"
                    >
                      {/* Full-bleed Photo Hero when citizen uploaded an image */}
                      {issue.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              url: issue.imageUrl!,
                              title: issue.title,
                              location: `${TEHSIL_LABELS[lang][issue.tehsil]} · ${issue.location}`,
                            })
                          }
                          className="relative block w-full aspect-[16/9] max-h-72 overflow-hidden bg-gray-900 cursor-pointer text-left"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={issue.imageUrl}
                            alt={issue.title}
                            loading="lazy"
                            onError={(e) => {
                              const parent = e.currentTarget.parentElement;
                              if (parent) parent.style.display = "none";
                            }}
                            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25" />

                          {/* Top Floating Badges */}
                          <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                            <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-[11px] font-bold">
                              {issue.category}
                            </span>
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border shadow-xs backdrop-blur-md ${statusBadge(
                                issue.status
                              )}`}
                            >
                              {getLocalizedIssueStatus(issue.status, lang)}
                            </span>
                          </div>

                          {/* Bottom Floating Location + Zoom Pill */}
                          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-[11px] font-semibold truncate">
                              <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                              <span className="truncate">
                                {TEHSIL_LABELS[lang][issue.tehsil]} ·{" "}
                                {issue.location}
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 dark:bg-black/65 text-gray-900 dark:text-white text-[10px] font-bold shrink-0">
                              <Expand className="w-3 h-3" />
                              {lang === "hi" ? "फ़ोटो देखें" : "View"}
                            </span>
                          </div>
                        </button>
                      )}

                      <div className="p-4 sm:p-5 space-y-3">
                        {/* Header row when there is NO photo */}
                        {!issue.imageUrl && (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-white/10 text-gray-700 dark:text-gray-300 text-[11px] font-bold">
                                {issue.category}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 dark:text-gray-400">
                                <MapPin className="w-3.5 h-3.5 text-[#C81E1E] dark:text-red-400 shrink-0" />
                                {TEHSIL_LABELS[lang][issue.tehsil]} ·{" "}
                                {issue.location}
                              </span>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${statusBadge(
                                issue.status
                              )}`}
                            >
                              {getLocalizedIssueStatus(issue.status, lang)}
                            </span>
                          </div>
                        )}

                        <h2 className="font-serif font-extrabold text-base sm:text-lg text-gray-900 dark:text-white leading-snug">
                          {issue.title}
                        </h2>

                        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                          {issue.summary}
                        </p>

                        {/* 4-Step Civic Progress Bar */}
                        <div className="pt-1">
                          <div className="grid grid-cols-4 gap-1.5">
                            {STATUS_STEPS.map((step, idx) => (
                              <div key={step} className="space-y-1">
                                <div
                                  className={`h-1.5 rounded-full transition-colors ${
                                    idx <= stepIndex
                                      ? issue.status === "Resolved"
                                        ? "bg-emerald-500"
                                        : "bg-[#C81E1E]"
                                      : "bg-gray-200 dark:bg-white/10"
                                  }`}
                                />
                                <p
                                  className={`text-[10px] font-semibold truncate ${
                                    idx <= stepIndex
                                      ? "text-gray-800 dark:text-gray-200"
                                      : "text-gray-400 dark:text-gray-500"
                                  }`}
                                >
                                  {getLocalizedIssueStatus(step, lang)}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>

                        {issue.impactNote && (
                          <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/20 text-xs font-semibold text-emerald-900 dark:text-emerald-300 flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            <span>
                              {t.impactPrefix} {issue.impactNote}
                            </span>
                          </div>
                        )}

                        <div className="pt-2.5 border-t border-gray-100 dark:border-white/5 flex items-center justify-between text-[11px] font-medium text-gray-500 dark:text-gray-400">
                          <span>
                            ID: {issue.id} · {t.byPrefix} {issue.reportedBy}
                          </span>
                          <span>{issue.reportedAt}</span>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>

          {/* Right: Safe Moderated Report Form */}
          <section className="lg:col-span-5 bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200/80 dark:border-[#262C36] p-5 sm:p-6 lg:sticky lg:top-20 min-w-0">
            <h2 className="font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#C81E1E] dark:text-red-400" />
              {t.formTitle}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {t.formSubtitle}
            </p>

            {submittedNotice && (
              <div className="mt-4 p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/25 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                {submittedNotice}
              </div>
            )}

            {submitError && (
              <div className="mt-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/25 text-xs font-semibold text-rose-900 dark:text-rose-200">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {/* Hidden honeypot for spam bots */}
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />
              <div>
                <label
                  htmlFor="awaaz-headline"
                  className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1"
                >
                  {t.headlineLabel}
                </label>
                <input
                  id="awaaz-headline"
                  type="text"
                  required
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.headlinePlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50/70 dark:bg-[#0E1116] text-sm focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/30 focus:border-[#C81E1E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="awaaz-tehsil"
                    className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1"
                  >
                    {t.tehsilLabel}
                  </label>
                  <select
                    id="awaaz-tehsil"
                    value={tehsil}
                    onChange={(e) =>
                      setTehsil(e.target.value as Exclude<Tehsil, "All">)
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50/70 dark:bg-[#0E1116] text-sm"
                  >
                    {TEHSILS.filter((item) => item !== "All").map((item) => (
                      <option key={item} value={item}>
                        {TEHSIL_LABELS[lang][item]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="awaaz-category"
                    className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1"
                  >
                    {t.categoryLabel}
                  </label>
                  <select
                    id="awaaz-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50/70 dark:bg-[#0E1116] text-sm"
                  >
                    {t.categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="awaaz-location"
                  className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1"
                >
                  {t.locationLabel}
                </label>
                <input
                  id="awaaz-location"
                  type="text"
                  required
                  maxLength={80}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={t.locationPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50/70 dark:bg-[#0E1116] text-sm focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/30 focus:border-[#C81E1E]"
                />
              </div>

              <div>
                <label
                  htmlFor="awaaz-details"
                  className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1"
                >
                  {t.detailsLabel}
                </label>
                <textarea
                  id="awaaz-details"
                  rows={3}
                  required
                  maxLength={400}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder={t.detailsPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50/70 dark:bg-[#0E1116] text-sm focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/30 focus:border-[#C81E1E]"
                />
              </div>

              <div>
                <label
                  htmlFor="awaaz-photo"
                  className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1"
                >
                  {t.photoLabel}
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 flex items-center justify-center gap-2 px-3 py-3 rounded-xl border border-dashed border-gray-300 dark:border-gray-600 hover:border-[#C81E1E] cursor-pointer text-xs font-semibold text-gray-600 dark:text-gray-300 bg-gray-50/70 dark:bg-[#0E1116] transition">
                    <Upload className="w-4 h-4 text-[#C81E1E] dark:text-red-400 shrink-0" />
                    <span className="truncate">
                      {photoFile ? photoFile.name : t.choosePhoto}
                    </span>
                    <input
                      id="awaaz-photo"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                  {photoPreview && (
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoFile(null);
                        setPhotoPreview(null);
                        setPhotoError(null);
                      }}
                      aria-label="Remove selected photo"
                      className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {photoPreview && (
                  <div className="mt-2 aspect-[16/9] max-h-40 rounded-xl overflow-hidden bg-gray-900">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoPreview}
                      alt="Selected issue preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                {photoError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold mt-1">
                    {photoError}
                  </p>
                )}
              </div>

              <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/20 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>{t.guidelineNote}</span>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-full bg-[#C81E1E] hover:bg-[#991B1B] disabled:opacity-60 text-white font-bold text-sm shadow-sm transition cursor-pointer"
              >
                {submitting
                  ? lang === "hi"
                    ? "भेजा जा रहा है..."
                    : "Submitting..."
                  : t.submitBtn}
              </button>
            </form>
          </section>
        </div>
      </div>

      {/* Full-Screen Photo Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-[#111827] rounded-3xl overflow-hidden border border-white/10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              aria-label="Close photo"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxImage.url}
              alt={lightboxImage.title}
              className="w-full max-h-[75vh] object-contain bg-black"
            />
            <div className="p-4 text-white space-y-0.5">
              <p className="text-xs font-semibold text-rose-400">
                {lightboxImage.location}
              </p>
              <p className="font-bold text-sm">{lightboxImage.title}</p>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
