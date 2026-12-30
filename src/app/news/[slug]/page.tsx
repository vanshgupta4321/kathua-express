import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import AppShell from "@/components/AppShell";
import ArticleReaderClient from "@/components/ArticleReaderClient";
import DbArticleReaderClient from "@/components/DbArticleReaderClient";
import { getArticleBySlug, NEWS_ARTICLES } from "@/lib/kathua-data";
import { getCanonicalArticleUrl } from "@/lib/posts";
import { getPublicPostBySlug, getRelatedPublicPosts } from "@/lib/server-posts";

export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<"/news/[slug]">): Promise<Metadata> {
  await connection();
  const { slug } = await params;

  const dbArticle = await getPublicPostBySlug(slug);
  if (dbArticle) {
    const canonicalUrl = getCanonicalArticleUrl(dbArticle.slug);
    return {
      title: dbArticle.title,
      description: dbArticle.excerpt || dbArticle.summary_bullets?.[0] || dbArticle.title,
      alternates: { canonical: canonicalUrl },
      openGraph: {
        title: dbArticle.title,
        description: dbArticle.excerpt || dbArticle.title,
        type: "article",
        url: canonicalUrl,
        publishedTime: dbArticle.published_at,
        modifiedTime: dbArticle.updated_at || dbArticle.published_at,
        authors: [dbArticle.source],
        images: dbArticle.image_url ? [{ url: dbArticle.image_url }] : undefined,
      },
      twitter: {
        card: dbArticle.image_url ? "summary_large_image" : "summary",
        title: dbArticle.title,
        description: dbArticle.excerpt || dbArticle.title,
        images: dbArticle.image_url ? [dbArticle.image_url] : undefined,
      },
    };
  }

  const staticArticle = getArticleBySlug(slug);
  if (!staticArticle) {
    return { title: "Article Not Found" };
  }

  const canonicalUrl = getCanonicalArticleUrl(staticArticle.slug);
  return {
    title: staticArticle.title,
    description: staticArticle.excerpt,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: staticArticle.title,
      description: staticArticle.summaryBullets[0],
      type: "article",
      url: canonicalUrl,
    },
  };
}

export default async function ArticlePage({
  params,
}: PageProps<"/news/[slug]">) {
  await connection();
  const { slug } = await params;

  // 1. Live Supabase published (or past-scheduled) article
  const dbArticle = await getPublicPostBySlug(slug);
  if (dbArticle) {
    const canonicalUrl = getCanonicalArticleUrl(dbArticle.slug);
    const related = await getRelatedPublicPosts(
      dbArticle.slug,
      dbArticle.category,
      4
    );
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: dbArticle.title,
      description: dbArticle.excerpt || dbArticle.title,
      datePublished: dbArticle.published_at,
      dateModified: dbArticle.updated_at || dbArticle.published_at,
      mainEntityOfPage: canonicalUrl,
      inLanguage: dbArticle.lang === "hi" ? "hi-IN" : "en-IN",
      ...(dbArticle.image_url ? { image: [dbArticle.image_url] } : {}),
      author: {
        "@type": "Organization",
        name: dbArticle.source || "The Kathua Express",
      },
      publisher: {
        "@type": "Organization",
        name: "The Kathua Express",
        url: new URL(canonicalUrl).origin,
      },
    };
    return (
      <AppShell>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <DbArticleReaderClient
          article={dbArticle}
          related={related}
          canonicalUrl={canonicalUrl}
        />
      </AppShell>
    );
  }

  // 2. Existing hardcoded articles continue working seamlessly
  const staticArticle = getArticleBySlug(slug);
  if (!staticArticle) {
    notFound();
  }

  const related = NEWS_ARTICLES.filter((a) => a.slug !== staticArticle.slug).slice(
    0,
    2
  );

  return (
    <AppShell>
      <ArticleReaderClient article={staticArticle} related={related} />
    </AppShell>
  );
}
