"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  Moon,
  Newspaper,
  PenSquare,
  PhoneCall,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
  Zap,
} from "lucide-react";
import {
  EmergencyContactsManager,
  FactChecksManager,
  PowerAlertsManager,
  UtilitiesManager,
} from "@/components/AdminSiteDataTabs";
import {
  CATEGORIES,
  CITIZEN_ISSUES,
  LIVE_UTILITIES,
  TEHSILS,
  type Category,
  type CitizenIssue,
  type Tehsil,
  type UtilityStatus,
} from "@/lib/kathua-data";
import { useLanguage, useOfficialPosts, useTheme } from "@/lib/preferences";
import { useLiveFeed } from "@/lib/use-live-feed";
import { CATEGORY_LABELS, TEHSIL_LABELS } from "@/lib/i18n";
import {
  getCanonicalArticleUrl,
  getEffectivePostStatus,
  slugifyTitle,
  toDatetimeLocalValue,
  type PostStatus,
} from "@/lib/posts";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type AdminSection =
  | "overview"
  | "compose"
  | "published"
  | "drafts"
  | "utility"
  | "awaaz"
  | "factchecks"
  | "power"
  | "helplines";

interface DbPost {
  id: string;
  slug?: string | null;
  title: string;
  excerpt: string;
  summary_bullets?: string[];
  body: string[];
  source: string;
  url: string;
  tehsil: string;
  category: string;
  image_url: string | null;
  lang: "en" | "hi";
  is_official: boolean;
  status?: PostStatus;
  scheduled_at?: string | null;
  published_at: string;
  updated_at?: string;
  fb_post_id?: string | null;
  fb_status?: "not_sent" | "posted" | "failed";
  fb_error?: string | null;
  fb_posted_at?: string | null;
}

interface ToastState {
  type: "success" | "error";
  text: string;
}

type AdminCitizenIssue = CitizenIssue & { isApproved?: boolean };

const INACTIVITY_LIMIT_MS = 30 * 60 * 1000; // 30 minutes
const LAST_ACTIVE_KEY = "kathua_admin_last_active";

export default function AdminDashboardPage() {
  const router = useRouter();
  const { lang, setLang } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { addPost: syncLocalPost, removePost: removeLocalPost } =
    useOfficialPosts();
  const {
    data: liveData,
    loading: liveLoading,
    refresh: refreshLive,
  } = useLiveFeed();

  const [section, setSection] = useState<AdminSection>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [backendLive, setBackendLive] = useState(false);
  const [loadingDb, setLoadingDb] = useState(true);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Database state
  const [posts, setPosts] = useState<DbPost[]>([]);
  const [utilities, setUtilities] = useState<UtilityStatus[]>(LIVE_UTILITIES);
  const [issues, setIssues] = useState<AdminCitizenIssue[]>(
    CITIZEN_ISSUES.map((i) => ({ ...i, isApproved: true }))
  );

  // Composer state
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postTitle, setPostTitle] = useState("");
  const [postSlug, setPostSlug] = useState("");
  const [postSlugEdited, setPostSlugEdited] = useState(false);
  const [postStatus, setPostStatus] = useState<PostStatus>("published");
  const [postScheduledAt, setPostScheduledAt] = useState("");
  const [postExistingImageUrl, setPostExistingImageUrl] = useState<string | null>(null);
  const [postsFilter, setPostsFilter] = useState<"all" | PostStatus>("all");
  const [postBody, setPostBody] = useState("");
  const [postTehsil, setPostTehsil] = useState<
    Exclude<Tehsil, "All"> | "Jammu & J&K"
  >("Kathua City");
  const [postCategory, setPostCategory] =
    useState<Exclude<Category, "All">>("Administration");
  const [postCredit, setPostCredit] = useState("DIPR J&K (Official)");
  const [postLang, setPostLang] = useState<"en" | "hi">("en");
  const [postImageFile, setPostImageFile] = useState<File | null>(null);
  const [postImagePreview, setPostImagePreview] = useState<string | null>(null);
  const [postToSocial, setPostToSocial] = useState(false);
  const [previewMode, setPreviewMode] = useState<"card" | "article">("card");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [publishingDraftId, setPublishingDraftId] = useState<string | null>(
    null
  );
  const [publishingFbId, setPublishingFbId] = useState<string | null>(null);
  const [previewModalPost, setPreviewModalPost] = useState<DbPost | null>(null);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const loadAllFromBackend = useCallback(
    async (withSpinner = true) => {
      if (withSpinner) setLoadingDb(true);
      try {
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          setAdminEmail(user?.email ?? null);
        }

        const [pRes, uRes, iRes] = await Promise.all([
          fetch("/api/admin/posts?scope=admin").then((r) =>
            r.ok ? r.json() : null
          ),
          fetch("/api/admin/utilities").then((r) => (r.ok ? r.json() : null)),
          fetch("/api/admin/issues?scope=admin").then((r) =>
            r.ok ? r.json() : null
          ),
        ]);

        if (pRes?.configured) {
          setBackendLive(true);
          setPosts(Array.isArray(pRes.posts) ? pRes.posts : []);
        }

        if (uRes?.configured) {
          setBackendLive(true);
          if (Array.isArray(uRes.utilities) && uRes.utilities.length > 0) {
            setUtilities((prev) =>
              prev.map((item) => {
                const match = uRes.utilities.find(
                  (db: {
                    id: string;
                    status: UtilityStatus["status"];
                    updated_at?: string;
                  }) => db.id === item.id
                );
                return match
                  ? {
                      ...item,
                      status: match.status,
                      updatedAt: match.updated_at
                        ? new Date(match.updated_at).toLocaleString("en-IN")
                        : item.updatedAt,
                    }
                  : item;
              })
            );
          }
        }

        if (iRes?.configured && Array.isArray(iRes.issues)) {
          const dbRows = iRes.issues as Array<{
            id: string;
            title: string;
            tehsil: CitizenIssue["tehsil"];
            location: string;
            category?: string;
            summary?: string;
            image_url?: string | null;
            status: CitizenIssue["status"];
            is_approved?: boolean;
            created_at?: string;
          }>;
          const dbMapped: AdminCitizenIssue[] = dbRows.map((db) => ({
            id: db.id,
            title: db.title,
            tehsil: db.tehsil,
            location: db.location,
            category: db.category || "Civic",
            summary: db.summary || "",
            imageUrl: db.image_url ?? null,
            status: db.status,
            isApproved: Boolean(db.is_approved),
            reportedBy: "Kathua Citizen",
            reportedAt: db.created_at
              ? new Date(db.created_at).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                })
              : "Recent",
          }));
          setIssues(dbMapped);
        }
      } catch {
        showToast("error", "Could not sync with Supabase database.");
      } finally {
        setLoadingDb(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAllFromBackend(false);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAllFromBackend]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      showToast("error", "Only JPEG, PNG, or WEBP images are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast("error", "Image must be smaller than 5 MB.");
      return;
    }
    setPostImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setPostImagePreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const compressImageForUpload = async (file: File): Promise<File> => {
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

    const maxWidth = 1280;
    const scale = Math.min(1, maxWidth / img.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    // Use JPEG (instead of WebP) so Facebook Pages & Instagram APIs accept the uploaded photo URL
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82)
    );
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), {
      type: "image/jpeg",
    });
  };

  const uploadImageToStorage = async (file: File): Promise<string | null> => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return null;
    const optimized = await compressImageForUpload(file).catch(() => file);
    const ext = optimized.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `official/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage
      .from("post-images")
      .upload(path, optimized, {
        contentType: optimized.type,
        upsert: false,
      });
    if (error) {
      throw new Error(error.message);
    }
    const { data } = supabase.storage.from("post-images").getPublicUrl(path);
    return data.publicUrl;
  };

  const resetComposer = () => {
    setEditingPostId(null);
    setPostTitle("");
    setPostSlug("");
    setPostSlugEdited(false);
    setPostStatus("published");
    setPostScheduledAt("");
    setPostBody("");
    setPostImageFile(null);
    setPostImagePreview(null);
    setPostExistingImageUrl(null);
    setPostToSocial(false);
  };

  const startEditPost = (p: DbPost) => {
    setEditingPostId(p.id);
    setPostTitle(p.title);
    setPostSlug(p.slug ?? slugifyTitle(p.title, p.id));
    setPostSlugEdited(true);
    setPostStatus(p.status ?? "published");
    setPostScheduledAt(toDatetimeLocalValue(p.scheduled_at));
    setPostBody(Array.isArray(p.body) ? p.body.join("\n\n") : p.title);
    setPostTehsil(
      (p.tehsil || "Kathua City") as Exclude<Tehsil, "All"> | "Jammu & J&K"
    );
    setPostCategory((p.category || "Administration") as Exclude<Category, "All">);
    setPostCredit(p.source || "DIPR J&K (Official)");
    setPostLang(p.lang === "hi" ? "hi" : "en");
    setPostImageFile(null);
    setPostExistingImageUrl(p.image_url ?? null);
    setPostImagePreview(p.image_url ?? null);
    setPostToSocial(false);
    setSection("compose");
  };

  const handlePublishOfficial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postBody.trim()) return;

    if (postStatus === "scheduled" && !postScheduledAt) {
      showToast("error", "Please pick a date and time to schedule this post.");
      return;
    }

    const paragraphs = postBody
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean);

    const scheduledIso =
      postStatus === "scheduled" && postScheduledAt
        ? new Date(postScheduledAt).toISOString()
        : null;

    setSubmitting(true);
    try {
      let uploadedImageUrl: string | null = postExistingImageUrl;
      if (postImageFile && backendLive) {
        uploadedImageUrl = await uploadImageToStorage(postImageFile);
      }

      // EDIT EXISTING POST (PATCH)
      if (editingPostId) {
        const res = await fetch("/api/admin/posts", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingPostId,
            title: postTitle.trim(),
            slug: postSlug.trim() || slugifyTitle(postTitle.trim(), editingPostId),
            excerpt: (paragraphs[0] || postTitle.trim()).slice(0, 200),
            summaryBullets: paragraphs.slice(0, 3),
            body: paragraphs.length > 0 ? paragraphs : [postTitle.trim()],
            source: postCredit,
            tehsil: postTehsil,
            category: postCategory,
            image: uploadedImageUrl,
            lang: postLang,
            status: postStatus,
            scheduledAt: scheduledIso,
            isOfficialPress: true,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Failed to update post.");
        }
        const updated: DbPost = data.post;
        setPosts((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        showToast("success", `Updated "${updated.title}" (${postStatus})`);
        resetComposer();
        setSection("published");
        return;
      }

      const id = `dipr-${Date.now()}`;
      const finalSlug = postSlug.trim() || slugifyTitle(postTitle.trim(), id);
      const payload = {
        id,
        slug: finalSlug,
        title: postTitle.trim(),
        excerpt: (paragraphs[0] || postTitle.trim()).slice(0, 200),
        summaryBullets: paragraphs.slice(0, 3),
        body: paragraphs.length > 0 ? paragraphs : [postTitle.trim()],
        source: postCredit,
        url: `/news/${finalSlug}`,
        tehsil: postTehsil,
        category: postCategory,
        image: uploadedImageUrl,
        lang: postLang,
        status: postStatus,
        scheduledAt: scheduledIso,
        isOfficialPress: true,
      };

      if (backendLive) {
        const res = await fetch("/api/admin/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Failed to save post.");
        }
        const saved: DbPost = data.post;
        const translated: DbPost | null = data.translatedPost ?? null;
        setPosts((prev) =>
          translated ? [saved, translated, ...prev] : [saved, ...prev]
        );
        setPreviewModalPost(saved);
      } else {
        const fallback: DbPost = {
          id,
          slug: finalSlug,
          title: payload.title,
          excerpt: payload.excerpt,
          summary_bullets: payload.summaryBullets,
          body: payload.body,
          source: payload.source,
          url: payload.url,
          tehsil: payload.tehsil,
          category: payload.category,
          image_url: postImagePreview,
          lang: payload.lang,
          status: postStatus,
          scheduled_at: scheduledIso,
          is_official: true,
          published_at: scheduledIso ?? new Date().toISOString(),
        };
        setPosts((prev) => [fallback, ...prev]);
        setPreviewModalPost(fallback);
      }

      if (postStatus === "published") {
        syncLocalPost({
          id,
          slug: finalSlug,
          title: payload.title,
          excerpt: payload.excerpt,
          summaryBullets: payload.summaryBullets,
          body: payload.body,
          source: payload.source,
          url: `/news/${finalSlug}`,
          publishedAt: "Just now",
          publishedIso: new Date().toISOString(),
          tehsil: payload.tehsil,
          category: payload.category,
          image: uploadedImageUrl ?? postImagePreview,
          imageAlt: payload.title,
          lang: payload.lang,
          isKathuaPriority: true,
          isOfficialPress: true,
        });
      }

      let socialNote = "";
      if (postToSocial && postStatus === "published" && backendLive) {
        const sRes = await fetch("/api/admin/social-publish", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            postId: id,
            title: payload.title,
            excerpt: payload.excerpt,
            imageUrl: uploadedImageUrl,
            articleUrl: getCanonicalArticleUrl(finalSlug),
            tehsil: payload.tehsil,
            category: payload.category,
            source: payload.source,
          }),
        });
        const sData = await sRes.json().catch(() => ({}));
        if (sRes.ok && sData.sent) {
          socialNote = " · Posted to Facebook Page ✓";
          setPosts((prev) =>
            prev.map((item) =>
              item.id === id
                ? {
                    ...item,
                    fb_status: "posted",
                    fb_post_id: sData.fbPostId ?? null,
                    fb_error: null,
                    fb_posted_at: sData.fbPostedAt ?? new Date().toISOString(),
                  }
                : item
            )
          );
        } else {
          socialNote = ` · Facebook post failed (${sData.error || "not configured"}) — Retry from Posts`;
          setPosts((prev) =>
            prev.map((item) =>
              item.id === id
                ? {
                    ...item,
                    fb_status: "failed",
                    fb_error: sData.error || "Not configured",
                  }
                : item
            )
          );
        }
      }

      const statusMsg =
        postStatus === "draft"
          ? "Saved as Draft"
          : postStatus === "scheduled"
          ? `Scheduled for ${new Date(postScheduledAt).toLocaleString("en-IN")}`
          : "Published live (EN + HI auto-translated)";
      showToast("success", `${statusMsg}: "${payload.title}"${socialNote}`);
      resetComposer();
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Failed to publish post."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handlePublishToFacebook = async (post: DbPost) => {
    setPublishingFbId(post.id);
    try {
      const articleUrl =
        post.url && post.url.startsWith("http")
          ? post.url
          : post.slug
          ? `${window.location.origin}/news/${encodeURIComponent(post.slug)}`
          : `${window.location.origin}/`;
      const sRes = await fetch("/api/admin/social-publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postId: post.id,
          title: post.title,
          excerpt: post.excerpt,
          imageUrl: post.image_url,
          articleUrl,
          tehsil: post.tehsil,
          category: post.category,
          source: post.source,
        }),
      });
      const sData = await sRes.json().catch(() => ({}));
      if (sRes.ok && sData.sent) {
        setPosts((prev) =>
          prev.map((item) =>
            item.id === post.id
              ? {
                  ...item,
                  fb_status: "posted",
                  fb_post_id: sData.fbPostId ?? null,
                  fb_error: null,
                  fb_posted_at: sData.fbPostedAt ?? new Date().toISOString(),
                }
              : item
          )
        );
        showToast("success", `Posted to Facebook Page: "${post.title}"`);
      } else if (sData.alreadyPosted) {
        setPosts((prev) =>
          prev.map((item) =>
            item.id === post.id
              ? {
                  ...item,
                  fb_status: "posted",
                  fb_post_id: sData.fbPostId ?? item.fb_post_id,
                }
              : item
          )
        );
        showToast("success", "Already posted on Facebook Page.");
      } else {
        setPosts((prev) =>
          prev.map((item) =>
            item.id === post.id
              ? {
                  ...item,
                  fb_status: "failed",
                  fb_error: sData.error || "Facebook publish failed",
                }
              : item
          )
        );
        showToast(
          "error",
          sData.error || "Failed to publish post to Facebook Page."
        );
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof Error
          ? err.message
          : "Failed to publish post to Facebook Page."
      );
    } finally {
      setPublishingFbId(null);
    }
  };

  const handleDeletePost = async (id: string) => {
    setDeletingId(id);
    try {
      if (backendLive) {
        const res = await fetch(
          `/api/admin/posts?id=${encodeURIComponent(id)}`,
          { method: "DELETE" }
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Failed to delete post.");
        }
      }
      const baseId = id.replace(/-(en|hi)$/, "");
      const removedSet = new Set([id, baseId, `${baseId}-en`, `${baseId}-hi`]);
      setPosts((prev) => prev.filter((p) => !removedSet.has(p.id)));
      removeLocalPost(id);
      if (previewModalPost?.id === id) setPreviewModalPost(null);
      showToast("success", "Post deleted from database.");
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Could not delete post."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handlePublishDraft = async (draft: {
    id: string;
    title: string;
    excerpt?: string;
    summaryBullets?: string[];
    body?: string[];
    source: string;
    url: string;
    tehsil: string;
    category: string;
    image?: string | null;
    lang?: "en" | "hi";
  }) => {
    setPublishingDraftId(draft.id);
    try {
      const safeBody =
        draft.body && draft.body.length > 0
          ? draft.body
          : [draft.excerpt || draft.title];
      const payload = {
        id: `wire-${draft.id}`.slice(0, 120),
        title: draft.title,
        excerpt: draft.excerpt || safeBody[0],
        summaryBullets: draft.summaryBullets ?? safeBody.slice(0, 3),
        body: safeBody,
        source: draft.source,
        url: draft.url || "/",
        tehsil: draft.tehsil || "Kathua City",
        category: draft.category || "Administration",
        image: draft.image ?? null,
        lang: draft.lang === "hi" ? "hi" : "en",
        isOfficialPress: false,
      };

      if (backendLive) {
        const res = await fetch("/api/admin/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "Failed to publish draft.");
        }
        setPosts((prev) => [data.post, ...prev]);
        setPreviewModalPost(data.post);
      }
      showToast("success", `Draft published to database: "${draft.title}"`);
    } catch (err) {
      showToast(
        "error",
        err instanceof Error ? err.message : "Could not publish draft."
      );
    } finally {
      setPublishingDraftId(null);
    }
  };

  const toggleIssueApproval = async (id: string, nextApproved: boolean) => {
    const target = issues.find((i) => i.id === id);
    if (!target) return;

    setIssues((prev) =>
      prev.map((i) => (i.id === id ? { ...i, isApproved: nextApproved } : i))
    );

    if (!backendLive) return;
    try {
      const res = await fetch("/api/admin/issues", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: target.id,
          title: target.title,
          tehsil: target.tehsil,
          location: target.location,
          category: target.category,
          summary: target.summary,
          status: target.status,
          is_approved: nextApproved,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Update failed");
      }
      showToast(
        "success",
        nextApproved
          ? `Approved & live on /awaaz: "${target.title}"`
          : `Hidden from public /awaaz: "${target.title}"`
      );
    } catch (err) {
      setIssues((prev) => prev.map((i) => (i.id === id ? target : i)));
      showToast(
        "error",
        err instanceof Error ? err.message : "Failed to update approval."
      );
    }
  };

  const deleteIssue = async (id: string) => {
    const target = issues.find((i) => i.id === id);
    if (!target) return;
    setIssues((prev) => prev.filter((i) => i.id !== id));

    if (!backendLive) return;
    try {
      const res = await fetch(
        `/api/admin/issues?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Delete failed");
      }
      showToast("success", "Citizen issue rejected & deleted.");
    } catch (err) {
      setIssues((prev) => [target, ...prev]);
      showToast(
        "error",
        err instanceof Error ? err.message : "Failed to delete issue."
      );
    }
  };

  const cycleIssueStatus = async (id: string) => {
    const order: CitizenIssue["status"][] = [
      "Reported",
      "Highlighted",
      "Action Taken",
      "Resolved",
    ];
    const target = issues.find((i) => i.id === id);
    if (!target) return;
    const next = order[(order.indexOf(target.status) + 1) % order.length];

    setIssues((prev) =>
      prev.map((i) => (i.id === id ? { ...i, status: next } : i))
    );

    if (!backendLive) return;
    try {
      const res = await fetch("/api/admin/issues", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: target.id,
          title: target.title,
          tehsil: target.tehsil,
          location: target.location,
          category: target.category,
          summary: target.summary,
          status: next,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Update failed");
      }
      showToast("success", `Issue updated to "${next}"`);
    } catch (err) {
      setIssues((prev) =>
        prev.map((i) => (i.id === id ? target : i))
      );
      showToast(
        "error",
        err instanceof Error ? err.message : "Failed to update issue."
      );
    }
  };

  const handleSignOut = useCallback(
    async (expired = false) => {
      try {
        localStorage.removeItem(LAST_ACTIVE_KEY);
      } catch {
        // Ignore storage errors
      }
      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      router.push(
        expired ? "/admin/login?error=session_expired" : "/admin/login"
      );
      router.refresh();
    },
    [router]
  );

  // Banking-style 30-minute inactivity auto-logout (works even across closed tabs/days)
  useEffect(() => {
    if (!backendLive) return;

    const readLastActive = (): number | null => {
      try {
        const raw = localStorage.getItem(LAST_ACTIVE_KEY);
        const parsed = raw ? Number(raw) : NaN;
        return Number.isFinite(parsed) ? parsed : null;
      } catch {
        return null;
      }
    };

    const writeLastActive = (ts: number) => {
      try {
        localStorage.setItem(LAST_ACTIVE_KEY, String(ts));
      } catch {
        // Ignore storage errors
      }
    };

    const now = Date.now();
    const last = readLastActive();
    if (last !== null && now - last >= INACTIVITY_LIMIT_MS) {
      void handleSignOut(true);
      return;
    }
    writeLastActive(now);

    let lastWrite = now;
    const bumpActivity = () => {
      const current = Date.now();
      if (current - lastWrite >= 15_000) {
        lastWrite = current;
        writeLastActive(current);
      }
    };

    const checkExpiry = () => {
      const stored = readLastActive();
      if (stored !== null && Date.now() - stored >= INACTIVITY_LIMIT_MS) {
        void handleSignOut(true);
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        checkExpiry();
      }
    };

    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((ev) =>
      window.addEventListener(ev, bumpActivity, { passive: true })
    );
    document.addEventListener("visibilitychange", onVisibility);
    const interval = window.setInterval(checkExpiry, 30_000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, bumpActivity));
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(interval);
    };
  }, [backendLive, handleSignOut]);

  const liveDrafts =
    lang === "hi" ? liveData?.articlesHi ?? [] : liveData?.articlesEn ?? [];
  const publishedDraftIds = new Set(posts.map((p) => p.id));

  const navItems: {
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "compose", label: "Compose & Preview", icon: PenSquare },
    {
      id: "published",
      label: "Published Posts",
      icon: Newspaper,
      badge: posts.length,
    },
    {
      id: "drafts",
      label: "Live Wire Drafts",
      icon: Sparkles,
      badge: liveDrafts.length,
    },
    {
      id: "utility",
      label: "Civic Utilities",
      icon: Radio,
      badge: utilities.filter((u) => u.status !== "Clear").length,
    },
    {
      id: "awaaz",
      label: "Awaaz Issues",
      icon: Megaphone,
      badge: issues.length,
    },
    { id: "factchecks", label: "Rumour Buster", icon: ShieldAlert },
    { id: "power", label: "Power Alerts", icon: Zap },
    { id: "helplines", label: "Helplines", icon: PhoneCall },
  ];

  const previewParagraphs = postBody
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen flex bg-[#F4F5F7] dark:bg-[#0B0E13] text-gray-900 dark:text-gray-100">
      {/* Desktop Dedicated CMS Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#111827] dark:bg-[#0E1116] text-gray-200 border-r border-white/10 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-white/10">
          <div className="relative w-9 h-9 rounded-xl overflow-hidden ring-1 ring-white/20 shrink-0">
            <Image
              src="/images/kathua-express-mic-logo.jpg"
              alt="The Kathua Express"
              fill
              sizes="36px"
              className="object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="font-serif font-extrabold text-sm text-white leading-tight tracking-tight">
              EXPRESS DESK
            </p>
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
              Admin CMS
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  active
                    ? "bg-[#C81E1E] text-white shadow-sm"
                    : "text-gray-300 hover:bg-white/8 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === "number" && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white/10 text-gray-300"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <div className="px-3 py-2 rounded-xl bg-white/5 border border-white/10">
            <div className="flex items-center gap-2 text-[11px] font-bold">
              <span
                className={`w-2 h-2 rounded-full ${
                  backendLive ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              <span className="text-gray-200">
                {backendLive ? "Supabase Connected" : "Preview Mode"}
              </span>
            </div>
            {adminEmail && (
              <p className="text-[11px] text-gray-400 truncate mt-1">
                {adminEmail}
              </p>
            )}
          </div>

          <Link
            href="/"
            target="_blank"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-bold text-white transition"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>View Live Site</span>
            <ExternalLink className="w-3 h-3 opacity-70" />
          </Link>

          <button
            type="button"
            onClick={() => void handleSignOut(false)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-rose-300 hover:bg-rose-500/15 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#111827] text-gray-200 flex flex-col h-full shadow-2xl">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
              <span className="font-serif font-extrabold text-white">
                EXPRESS DESK
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer ${
                      active
                        ? "bg-[#C81E1E] text-white"
                        : "text-gray-300 hover:bg-white/10"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {typeof item.badge === "number" && (
                      <span className="text-[11px] bg-white/10 px-2 py-0.5 rounded-full">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-white/10 space-y-2">
              <Link
                href="/"
                target="_blank"
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 text-xs font-bold text-white"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                View Live Site
              </Link>
              <button
                type="button"
                onClick={() => void handleSignOut(false)}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-rose-300 hover:bg-rose-500/15 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Dedicated Admin Top Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/90 dark:bg-[#161B22]/90 backdrop-blur-md border-b border-gray-200 dark:border-[#262C36] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-xl border border-gray-200 dark:border-[#262C36] text-gray-700 dark:text-gray-200 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-bold text-base sm:text-lg text-gray-900 dark:text-white truncate">
                {navItems.find((n) => n.id === section)?.label}
              </h1>
              <p className="text-[11px] text-gray-500 dark:text-gray-400 hidden sm:block">
                The Kathua Express · Private Newsroom Console
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "hi" : "en")}
              className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-[#262C36] text-xs font-bold hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer"
            >
              {lang === "en" ? "EN / हिं" : "हिं / EN"}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="w-9 h-9 rounded-xl border border-gray-200 dark:border-[#262C36] flex items-center justify-center text-gray-700 dark:text-amber-300 cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5"
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSection("compose")}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#C81E1E] hover:bg-[#991B1B] text-white text-xs font-bold shadow-xs cursor-pointer transition"
            >
              <PenSquare className="w-3.5 h-3.5" />
              New Post
            </button>
          </div>
        </header>

        {/* Global Toast */}
        {toast && (
          <div className="px-4 sm:px-6 pt-4">
            <div
              className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold ${
                toast.type === "success"
                  ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200"
                  : "bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-900 dark:text-rose-200"
              }`}
            >
              <span className="flex items-center gap-2">
                {toast.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                {toast.text}
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Section Content */}
        <main className="flex-1 p-4 sm:p-6 space-y-6 max-w-7xl w-full mx-auto">
          {/* OVERVIEW */}
          {section === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200 dark:border-[#262C36] p-5">
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                    Published in DB
                  </p>
                  <p className="text-3xl font-extrabold mt-2">{posts.length}</p>
                  <button
                    type="button"
                    onClick={() => setSection("published")}
                    className="text-xs font-bold text-[#C81E1E] dark:text-red-400 mt-3 hover:underline cursor-pointer"
                  >
                    Manage posts →
                  </button>
                </div>
                <div className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200 dark:border-[#262C36] p-5">
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                    Live Wire Drafts
                  </p>
                  <p className="text-3xl font-extrabold mt-2">
                    {liveDrafts.length}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection("drafts")}
                    className="text-xs font-bold text-[#C81E1E] dark:text-red-400 mt-3 hover:underline cursor-pointer"
                  >
                    Review drafts →
                  </button>
                </div>
                <div className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200 dark:border-[#262C36] p-5">
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                    Active Alerts
                  </p>
                  <p className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 mt-2">
                    {utilities.filter((u) => u.status !== "Clear").length}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection("utility")}
                    className="text-xs font-bold text-[#C81E1E] dark:text-red-400 mt-3 hover:underline cursor-pointer"
                  >
                    Update status →
                  </button>
                </div>
                <div className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200 dark:border-[#262C36] p-5">
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                    Awaaz Issues
                  </p>
                  <p className="text-3xl font-extrabold text-rose-600 dark:text-rose-400 mt-2">
                    {issues.length}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection("awaaz")}
                    className="text-xs font-bold text-[#C81E1E] dark:text-red-400 mt-3 hover:underline cursor-pointer"
                  >
                    Moderate issues →
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200 dark:border-[#262C36] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-base">Recent Published</h2>
                    <button
                      type="button"
                      onClick={() => setSection("compose")}
                      className="text-xs font-bold text-[#C81E1E] dark:text-red-400 hover:underline cursor-pointer"
                    >
                      + Write New
                    </button>
                  </div>
                  {loadingDb ? (
                    <div className="py-10 flex justify-center text-gray-400">
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </div>
                  ) : posts.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-dashed border-gray-300 dark:border-[#262C36] text-center space-y-3">
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        No posts in Supabase yet. Write your first official
                        story with live preview!
                      </p>
                      <button
                        type="button"
                        onClick={() => setSection("compose")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C81E1E] text-white text-xs font-bold cursor-pointer"
                      >
                        <PenSquare className="w-3.5 h-3.5" />
                        Open Composer
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100 dark:divide-white/5">
                      {posts.slice(0, 5).map((p) => (
                        <div
                          key={p.id}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-[11px] font-bold text-[#C81E1E] dark:text-red-400">
                              {p.source} · {p.tehsil}
                            </p>
                            <p className="text-sm font-semibold truncate">
                              {p.title}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPreviewModalPost(p)}
                            className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-white/10 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 hover:bg-gray-200 dark:hover:bg-white/15"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Preview
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200 dark:border-[#262C36] p-5 space-y-3">
                  <h2 className="font-bold text-base">Quick Actions</h2>
                  <button
                    type="button"
                    onClick={() => setSection("compose")}
                    className="w-full p-4 rounded-xl bg-gray-50 dark:bg-[#0E1116] hover:border-[#C81E1E]/50 border border-gray-200 dark:border-[#262C36] text-left transition cursor-pointer"
                  >
                    <p className="font-bold text-sm">
                      Compose & Live Preview
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      Write news, upload photo to Supabase Storage & preview
                      before publishing.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection("utility")}
                    className="w-full p-4 rounded-xl bg-gray-50 dark:bg-[#0E1116] hover:border-[#C81E1E]/50 border border-gray-200 dark:border-[#262C36] text-left transition cursor-pointer"
                  >
                    <p className="font-bold text-sm">
                      Update Highway & Power Status
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      Flip NH-44, Atal Setu or power feeders between Clear,
                      Caution, Alert.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadAllFromBackend()}
                    className="w-full py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        loadingDb ? "animate-spin" : ""
                      }`}
                    />
                    Sync Database Now
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* COMPOSE & LIVE PREVIEW (SPLIT SCREEN) */}
          {section === "compose" && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left: Editor Form */}
              <form
                onSubmit={handlePublishOfficial}
                className="xl:col-span-6 bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200 dark:border-[#262C36] p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-bold text-lg">
                      {editingPostId ? "Edit Post" : "Post Composer"}
                    </h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {editingPostId
                        ? "Update headline, slug, content, image, or publishing status."
                        : "Save as Draft, Publish Live, or Schedule for a future time."}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {editingPostId && (
                      <button
                        type="button"
                        onClick={resetComposer}
                        className="px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-white/10 text-[11px] font-bold text-gray-700 dark:text-gray-200 cursor-pointer"
                      >
                        Cancel Edit
                      </button>
                    )}
                    <div className="inline-flex rounded-xl border border-gray-200 dark:border-[#262C36] p-0.5 bg-gray-50 dark:bg-[#0E1116]">
                      {(["en", "hi"] as const).map((l) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => setPostLang(l)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            postLang === l
                              ? "bg-[#C81E1E] text-white"
                              : "text-gray-500"
                          }`}
                        >
                          {l === "en" ? "EN" : "HI"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Headline
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={240}
                    value={postTitle}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPostTitle(val);
                      if (!postSlugEdited) {
                        setPostSlug(slugifyTitle(val, ""));
                      }
                    }}
                    placeholder="e.g. DC Kathua issues NH-44 traffic advisory for weekend..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50/80 dark:bg-[#0E1116] text-sm focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/30"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      URL Slug (unique)
                    </label>
                    <input
                      type="text"
                      value={postSlug}
                      onChange={(e) => {
                        setPostSlugEdited(true);
                        setPostSlug(
                          e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]+/g, "-")
                            .replace(/--+/g, "-")
                        );
                      }}
                      placeholder="dc-kathua-nh44-advisory"
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50/80 dark:bg-[#0E1116] text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/30"
                    />
                    <p className="text-[10px] text-gray-400 mt-1 truncate">
                      /news/{postSlug || "auto-generated"}
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Publishing Status
                    </label>
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50 dark:bg-[#0E1116]">
                      {(
                        [
                          { id: "draft", label: "Draft" },
                          { id: "published", label: "Publish" },
                          { id: "scheduled", label: "Schedule" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPostStatus(opt.id)}
                          className={`py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                            postStatus === opt.id
                              ? opt.id === "published"
                                ? "bg-emerald-600 text-white"
                                : opt.id === "scheduled"
                                ? "bg-amber-500 text-gray-950"
                                : "bg-gray-800 dark:bg-white text-white dark:text-gray-900"
                              : "text-gray-500 hover:text-gray-900 dark:hover:text-white"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {postStatus === "scheduled" && (
                  <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 space-y-1.5">
                    <label className="block text-xs font-bold text-amber-900 dark:text-amber-300">
                      Publish Date &amp; Time (your local timezone)
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={postScheduledAt}
                      onChange={(e) => setPostScheduledAt(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-amber-300/70 dark:border-amber-500/30 bg-white dark:bg-[#0E1116] text-sm"
                    />
                    <p className="text-[11px] text-amber-800/80 dark:text-amber-200/80">
                      Stored in UTC. Hidden from public feeds &amp; /news/[slug] until this exact time.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Area</label>
                    <select
                      value={postTehsil}
                      onChange={(e) =>
                        setPostTehsil(
                          e.target.value as
                            | Exclude<Tehsil, "All">
                            | "Jammu & J&K"
                        )
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50/80 dark:bg-[#0E1116] text-sm"
                    >
                      {TEHSILS.filter((item) => item !== "All").map((item) => (
                        <option key={item} value={item}>
                          {TEHSIL_LABELS[postLang][item]}
                        </option>
                      ))}
                      <option value="Jammu & J&K">
                        {TEHSIL_LABELS[postLang]["Jammu & J&K"]}
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Category
                    </label>
                    <select
                      value={postCategory}
                      onChange={(e) =>
                        setPostCategory(
                          e.target.value as Exclude<Category, "All">
                        )
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50/80 dark:bg-[#0E1116] text-sm"
                    >
                      {CATEGORIES.filter((c) => c !== "All").map((c) => (
                        <option key={c} value={c}>
                          {CATEGORY_LABELS[postLang][c]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">
                      Source Credit
                    </label>
                    <select
                      value={postCredit}
                      onChange={(e) => setPostCredit(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50/80 dark:bg-[#0E1116] text-sm"
                    >
                      <option>DIPR J&amp;K (Official)</option>
                      <option>PIB Jammu (Official)</option>
                      <option>DC Office Kathua</option>
                      <option>The Kathua Express Desk</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Story Content (new line = new paragraph)
                  </label>
                  <textarea
                    rows={6}
                    required
                    value={postBody}
                    onChange={(e) => setPostBody(e.target.value)}
                    placeholder="Write the full press release or news report here..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-[#262C36] bg-gray-50/80 dark:bg-[#0E1116] text-sm focus:outline-none focus:ring-2 focus:ring-[#C81E1E]/30 leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1">
                    Cover Photo (uploads to Supabase Storage · max 5 MB)
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-gray-300 dark:border-gray-600 hover:border-[#C81E1E] cursor-pointer text-xs font-semibold text-gray-600 dark:text-gray-300 bg-gray-50/70 dark:bg-[#0E1116]">
                      <Upload className="w-4 h-4 text-[#C81E1E] dark:text-red-400" />
                      <span>
                        {postImageFile
                          ? postImageFile.name
                          : "Choose JPEG, PNG, or WEBP"}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoChange}
                        className="hidden"
                      />
                    </label>
                    {postImagePreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setPostImageFile(null);
                          setPostImagePreview(null);
                          setPostExistingImageUrl(null);
                        }}
                        className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 cursor-pointer"
                        aria-label="Remove image"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Sleek Social Auto-Publish Toggle Card */}
                <div
                  role="switch"
                  aria-checked={postToSocial}
                  tabIndex={0}
                  onClick={() => setPostToSocial((prev) => !prev)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPostToSocial((prev) => !prev);
                    }
                  }}
                  className={`rounded-2xl border p-4 transition-all cursor-pointer select-none ${
                    postToSocial
                      ? "bg-gradient-to-r from-[#1877F2]/8 via-white to-[#E1306C]/8 dark:from-[#1877F2]/15 dark:via-[#161B22] dark:to-[#E1306C]/15 border-[#1877F2]/40 dark:border-[#1877F2]/50 shadow-xs"
                      : "bg-gray-50/70 dark:bg-[#0E1116] border-gray-200 dark:border-[#262C36] hover:border-gray-300 dark:hover:border-gray-600"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex items-center -space-x-1.5 shrink-0">
                        <span className="w-8 h-8 rounded-xl bg-[#1877F2] text-white flex items-center justify-center shadow-xs ring-2 ring-white dark:ring-[#161B22]">
                          <svg
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            className="w-4 h-4"
                            aria-hidden="true"
                          >
                            <path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V21h3.3z" />
                          </svg>
                        </span>
                        <span className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white flex items-center justify-center shadow-xs ring-2 ring-white dark:ring-[#161B22]">
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-4 h-4"
                            aria-hidden="true"
                          >
                            <rect width="18" height="18" x="3" y="3" rx="5" />
                            <circle cx="12" cy="12" r="4" />
                            <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                          </svg>
                        </span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white">
                            Social Auto-Publish
                          </p>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                              postToSocial
                                ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                                : "bg-gray-200/80 dark:bg-white/10 text-gray-500 dark:text-gray-400"
                            }`}
                          >
                            {postToSocial ? "ON" : "OFF"}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                          Direct Facebook Page via Meta Graph API
                        </p>
                      </div>
                    </div>

                    {/* Smooth Toggle Pill */}
                    <span
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        postToSocial
                          ? "bg-emerald-500"
                          : "bg-gray-300 dark:bg-gray-700"
                      }`}
                    >
                      <span
                        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform ${
                          postToSocial ? "translate-x-5.5" : "translate-x-1"
                        }`}
                      />
                    </span>
                  </div>

                  {postToSocial && (
                    <div className="mt-3 pt-2.5 border-t border-gray-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-gray-600 dark:text-gray-300">
                        {postImageFile
                          ? "✓ Cover photo ready for Facebook Page"
                          : "⚠ No photo — will post as text + link card"}
                      </span>
                      <span className="font-bold text-[#1877F2] dark:text-sky-400">
                        Auto-hashtags included
                      </span>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 rounded-xl bg-[#C81E1E] hover:bg-[#991B1B] disabled:opacity-60 text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer transition"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      {editingPostId
                        ? "Update Post"
                        : postStatus === "draft"
                        ? "Save as Draft"
                        : postStatus === "scheduled"
                        ? "Schedule Post"
                        : "Publish Live"}
                    </>
                  )}
                </button>
              </form>

              {/* Right: Real-Time Reader Preview */}
              <div className="xl:col-span-6 bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200 dark:border-[#262C36] p-5 sm:p-6 space-y-4 xl:sticky xl:top-24">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                    <Eye className="w-4 h-4 text-[#C81E1E]" />
                    Live Reader Preview
                  </span>
                  <div className="inline-flex rounded-xl border border-gray-200 dark:border-[#262C36] p-0.5 bg-gray-50 dark:bg-[#0E1116]">
                    <button
                      type="button"
                      onClick={() => setPreviewMode("card")}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        previewMode === "card"
                          ? "bg-gray-900 dark:bg-white text-white dark:text-gray-900"
                          : "text-gray-500"
                      }`}
                    >
                      Feed Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode("article")}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        previewMode === "article"
                          ? "bg-gray-900 dark:bg-white text-white dark:text-gray-900"
                          : "text-gray-500"
                      }`}
                    >
                      Full Article
                    </button>
                  </div>
                </div>

                {previewMode === "card" ? (
                  <article className="rounded-2xl border border-gray-200 dark:border-[#262C36] overflow-hidden bg-[#FAF9F7] dark:bg-[#0E1116] shadow-sm">
                    {postImagePreview ? (
                      <div className="aspect-[16/9] bg-gray-900 overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={postImagePreview}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[16/9] bg-gradient-to-br from-gray-100 to-gray-200 dark:from-[#1A202A] dark:to-[#11161D] flex items-center justify-center text-xs font-semibold text-gray-400">
                        Cover photo will appear here
                      </div>
                    )}
                    <div className="p-4 sm:p-5 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#C81E1E] text-white">
                          {postCategory}
                        </span>
                        <span className="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400">
                          <MapPin className="w-3 h-3" />
                          {postTehsil}
                        </span>
                        <span className="text-gray-400">· Just now</span>
                      </div>
                      <h3 className="font-serif font-extrabold text-xl leading-snug text-gray-900 dark:text-white">
                        {postTitle.trim() ||
                          "Your headline will preview here as you type..."}
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-3 leading-relaxed">
                        {previewParagraphs[0] ||
                          "Start writing your story content on the left to see how readers will see it on the homepage feed."}
                      </p>
                      <div className="pt-2 border-t border-gray-200/70 dark:border-white/5 text-[11px] font-bold text-gray-500 dark:text-gray-400">
                        {postCredit}
                      </div>
                    </div>
                  </article>
                ) : (
                  <article className="rounded-2xl border border-gray-200 dark:border-[#262C36] p-5 sm:p-6 bg-[#FAF9F7] dark:bg-[#0E1116] space-y-4 max-h-[540px] overflow-y-auto">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#C81E1E]/10 text-[#C81E1E] dark:text-red-400">
                        {postCategory}
                      </span>
                      <span className="text-gray-500">{postTehsil}</span>
                      <span className="text-gray-400">· {postCredit}</span>
                    </div>
                    <h2 className="font-serif font-extrabold text-2xl leading-tight">
                      {postTitle.trim() ||
                        "Your full article headline preview..."}
                    </h2>
                    {postImagePreview && (
                      <div className="aspect-[16/9] rounded-xl overflow-hidden bg-gray-900">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={postImagePreview}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="space-y-3 text-sm leading-relaxed text-gray-700 dark:text-gray-300">
                      {previewParagraphs.length > 0 ? (
                        previewParagraphs.map((para, idx) => (
                          <p key={idx}>{para}</p>
                        ))
                      ) : (
                        <p className="text-gray-400">
                          Full article paragraphs will appear here live...
                        </p>
                      )}
                    </div>
                  </article>
                )}
              </div>
            </div>
          )}

          {/* PUBLISHED POSTS */}
          {section === "published" && (
            <div className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200 dark:border-[#262C36] overflow-hidden">
              <div className="p-5 border-b border-gray-200 dark:border-[#262C36] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-base">
                    All Posts ({posts.length})
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    Manage Draft, Scheduled, and Published posts synced with Supabase.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="inline-flex rounded-xl border border-gray-200 dark:border-[#262C36] p-0.5 bg-gray-50 dark:bg-[#0E1116]">
                    {(["all", "published", "draft", "scheduled"] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setPostsFilter(f)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize cursor-pointer ${
                          postsFilter === f
                            ? "bg-[#C81E1E] text-white"
                            : "text-gray-500"
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadAllFromBackend()}
                    className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-[#262C36] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${loadingDb ? "animate-spin" : ""}`}
                    />
                    Refresh
                  </button>
                </div>
              </div>
              {posts.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm text-gray-500">
                    No published posts found in database.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSection("compose")}
                    className="px-4 py-2 rounded-xl bg-[#C81E1E] text-white text-xs font-bold cursor-pointer"
                  >
                    Create First Post
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-white/5">
                  {posts
                    .filter((p) => {
                      if (postsFilter === "all") return true;
                      return getEffectivePostStatus(p) === postsFilter;
                    })
                    .map((p) => {
                      const effective = getEffectivePostStatus(p);
                      return (
                    <div
                      key={p.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        {p.image_url && (
                          <div className="w-20 h-14 rounded-xl overflow-hidden bg-gray-900 shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={p.image_url}
                              alt={p.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                                effective === "published"
                                  ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                                  : effective === "scheduled"
                                  ? "bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300"
                                  : "bg-gray-200 dark:bg-white/15 text-gray-700 dark:text-gray-200"
                              }`}
                            >
                              {effective === "published"
                                ? "LIVE"
                                : effective === "scheduled"
                                ? "SCHEDULED"
                                : "DRAFT"}
                            </span>
                            <span className="text-[#C81E1E] dark:text-red-400">
                              {p.source}
                            </span>
                            <span className="text-gray-400">·</span>
                            <span className="text-gray-500">{p.tehsil}</span>
                            <span className="text-gray-400">·</span>
                            <span className="text-gray-500">{p.category}</span>
                          </div>
                          <p className="font-bold text-sm mt-0.5 line-clamp-2">
                            {p.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-400 mt-1">
                            <span>
                              {effective === "scheduled" && p.scheduled_at
                                ? `Scheduled: ${new Date(p.scheduled_at).toLocaleString("en-IN")}`
                                : new Date(p.published_at).toLocaleString("en-IN")}
                            </span>
                            {p.slug && (
                              <span className="font-mono text-[10px] text-gray-400">
                                /news/{p.slug}
                              </span>
                            )}
                            {p.fb_status === "posted" && (
                              p.fb_post_id ? (
                                <a
                                  href={`https://www.facebook.com/${p.fb_post_id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold hover:underline"
                                >
                                  FB Posted
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                                  FB Posted
                                </span>
                              )
                            )}
                            {p.fb_status === "failed" && (
                              <span
                                title={p.fb_error || "Facebook publish failed"}
                                className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 font-bold"
                              >
                                FB Failed
                              </span>
                            )}
                          </div>
                          {p.fb_status === "failed" && p.fb_error && (
                            <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1 line-clamp-1">
                              {p.fb_error}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditPost(p)}
                          className="px-3 py-2 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                        >
                          <PenSquare className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        {effective === "published" && p.slug && (
                          <Link
                            href={`/news/${p.slug}`}
                            target="_blank"
                            className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-emerald-100"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Open
                          </Link>
                        )}
                        {effective === "published" && p.fb_status !== "posted" && (
                          <button
                            type="button"
                            disabled={publishingFbId === p.id || !backendLive}
                            onClick={() => void handlePublishToFacebook(p)}
                            className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                              p.fb_status === "failed"
                                ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 hover:bg-amber-100"
                                : "bg-[#1877F2]/10 text-[#1877F2] dark:text-sky-400 hover:bg-[#1877F2]/20"
                            }`}
                          >
                            {publishingFbId === p.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            {p.fb_status === "failed" ? "Retry FB" : "Post to FB"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setPreviewModalPost(p)}
                          className="px-3 py-2 rounded-xl bg-gray-100 dark:bg-white/10 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-gray-200 dark:hover:bg-white/15"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Preview
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === p.id}
                          onClick={() => void handleDeletePost(p.id)}
                          className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-rose-100 disabled:opacity-60"
                        >
                          {deletingId === p.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                          Delete
                        </button>
                      </div>
                    </div>
                      );
                    })}
                </div>
              )}
            </div>
          )}

          {/* LIVE WIRE DRAFTS */}
          {section === "drafts" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  One-click publish auto-fetched Kathua stories straight into
                  Supabase.
                </p>
                <button
                  type="button"
                  onClick={refreshLive}
                  disabled={liveLoading}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-[#161B22] border border-gray-200 dark:border-[#262C36] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      liveLoading ? "animate-spin" : ""
                    }`}
                  />
                  Sync Live Wire
                </button>
              </div>
              <div className="space-y-3">
                {liveDrafts.slice(0, 10).map((d) => {
                  const wireId = `wire-${d.id}`.slice(0, 120);
                  const isPublished = publishedDraftIds.has(wireId);
                  return (
                    <div
                      key={d.id}
                      className="bg-white dark:bg-[#161B22] rounded-2xl border border-gray-200 dark:border-[#262C36] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        {d.image && (
                          <div className="w-20 h-16 rounded-xl overflow-hidden bg-gray-900 shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={d.image}
                              alt={d.imageAlt}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 inline-flex items-center gap-1">
                              <FileText className="w-3 h-3" />
                              {d.source}
                            </span>
                            <span className="text-[#C81E1E] dark:text-red-400">
                              {d.tehsil}
                            </span>
                            <span className="text-gray-400">
                              · {d.publishedAt}
                            </span>
                          </div>
                          <p className="font-bold text-sm leading-snug">
                            {d.title}
                          </p>
                          <a
                            href={d.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            Verify source
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={isPublished || publishingDraftId === d.id}
                        onClick={() =>
                          void handlePublishDraft({
                            id: d.id,
                            title: d.title,
                            excerpt: d.excerpt,
                            summaryBullets: d.summaryBullets,
                            body: d.body,
                            source: d.source,
                            url: d.url,
                            tehsil: d.tehsil,
                            category: d.category,
                            image: d.image,
                            lang: d.lang,
                          })
                        }
                        className={`px-4 py-2.5 rounded-xl text-xs font-bold shrink-0 inline-flex items-center gap-1.5 cursor-pointer transition ${
                          isPublished
                            ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                            : "bg-[#C81E1E] hover:bg-[#991B1B] text-white disabled:opacity-60"
                        }`}
                      >
                        {publishingDraftId === d.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                        {isPublished ? "Published" : "Publish to DB"}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* CIVIC UTILITIES */}
          {section === "utility" && <UtilitiesManager showToast={showToast} />}

          {/* RUMOUR BUSTER / FACT CHECKS */}
          {section === "factchecks" && (
            <FactChecksManager showToast={showToast} />
          )}

          {/* SCHEDULED POWER ALERTS */}
          {section === "power" && <PowerAlertsManager showToast={showToast} />}

          {/* EMERGENCY HELPLINES */}
          {section === "helplines" && (
            <EmergencyContactsManager showToast={showToast} />
          )}

          {/* AWAAZ ISSUES */}
          {section === "awaaz" && (
            <div className="space-y-3">
              {issues.map((issue) => {
                const approved = issue.isApproved !== false;
                return (
                  <div
                    key={issue.id}
                    className={`bg-white dark:bg-[#161B22] rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      approved
                        ? "border-gray-200 dark:border-[#262C36]"
                        : "border-amber-300 dark:border-amber-500/40 bg-amber-50/40 dark:bg-amber-500/5"
                    }`}
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      {issue.imageUrl && (
                        <a
                          href={issue.imageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-24 h-18 rounded-xl overflow-hidden bg-gray-900 shrink-0 ring-1 ring-gray-200 dark:ring-white/10 hover:opacity-90 transition"
                          title="Open full photo"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={issue.imageUrl}
                            alt={issue.title}
                            className="w-full h-full object-cover"
                          />
                        </a>
                      )}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-gray-500 dark:text-gray-400">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                              approved
                                ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                                : "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300"
                            }`}
                          >
                            {approved ? "Live" : "Pending Review"}
                          </span>
                          <span>
                            {issue.id} · {issue.tehsil} · {issue.location}
                          </span>
                        </div>
                        <p className="font-bold text-sm">{issue.title}</p>
                        {issue.summary && (
                          <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
                            {issue.summary}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!approved ? (
                        <button
                          type="button"
                          onClick={() => void toggleIssueApproval(issue.id, true)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve &amp; Publish
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void cycleIssueStatus(issue.id)}
                          className="px-3.5 py-2 rounded-xl bg-gray-900 dark:bg-white/10 hover:bg-[#C81E1E] text-white text-xs font-bold cursor-pointer transition"
                        >
                          {issue.status} ↻
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deleteIssue(issue.id)}
                        aria-label="Reject and delete issue"
                        title="Reject & Delete"
                        className="p-2 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-100 cursor-pointer transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Published Post Preview Modal */}
      {previewModalPost && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewModalPost(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-[#161B22] rounded-3xl border border-gray-200 dark:border-[#262C36] shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-gray-200 dark:border-[#262C36] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                Published Post Preview
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalPost(null)}
                className="p-1.5 rounded-xl hover:bg-gray-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="px-2.5 py-0.5 rounded-full bg-[#C81E1E] text-white">
                  {previewModalPost.category}
                </span>
                <span className="text-gray-500">{previewModalPost.tehsil}</span>
                <span className="text-gray-400">
                  · {previewModalPost.source}
                </span>
              </div>
              <h2 className="font-serif font-extrabold text-2xl leading-tight">
                {previewModalPost.title}
              </h2>
              {previewModalPost.image_url && (
                <div className="aspect-[16/9] rounded-2xl overflow-hidden bg-gray-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewModalPost.image_url}
                    alt={previewModalPost.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="space-y-3 text-sm leading-relaxed text-gray-700 dark:text-gray-300">
                {previewModalPost.body.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-gray-200 dark:border-[#262C36] flex items-center justify-between gap-2 bg-gray-50 dark:bg-[#0E1116]">
              <button
                type="button"
                onClick={() => setPreviewModalPost(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-[#262C36] text-xs font-bold cursor-pointer"
              >
                Close
              </button>
              <Link
                href="/"
                target="_blank"
                className="px-4 py-2 rounded-xl bg-[#C81E1E] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                Open Live Site
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
