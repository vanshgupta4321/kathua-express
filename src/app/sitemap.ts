import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { SITE_URL } from "@/lib/posts";
import { getAllPublicPostSlugs } from "@/lib/server-posts";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();

  const staticRoutes = [
    "",
    "/utility",
    "/awaaz",
    "/jobs",
    "/podcast",
    "/saved",
    "/about",
    "/privacy",
  ].map((route) => ({
    url: `${SITE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: (route === "" || route === "/utility"
      ? "hourly"
      : "daily") as "hourly" | "daily",
    priority: route === "" ? 1 : 0.8,
  }));

  const dbPosts = await getAllPublicPostSlugs();
  const articleRoutes: MetadataRoute.Sitemap = dbPosts.map((post) => ({
    url: `${SITE_URL}/news/${encodeURIComponent(post.slug)}`,
    lastModified: new Date(post.updated_at || post.published_at),
    changeFrequency: "daily",
    priority: 0.9,
  }));

  return [...staticRoutes, ...articleRoutes];
}
