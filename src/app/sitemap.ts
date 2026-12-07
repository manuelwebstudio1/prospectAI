import type { MetadataRoute } from "next";
import { listBlogPosts } from "@/content/blog";
import { CANONICAL_SITE_URL, publicPages } from "@/config/seo";

function url(path: string) {
  if (!path || path === "/") return CANONICAL_SITE_URL;
  return `${CANONICAL_SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = publicPages.map((page) => ({
    url: url(page.path),
    lastModified: new Date(),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));

  const posts = listBlogPosts().map((post) => ({
    url: url(`/blog/${post.slug}`),
    lastModified: new Date(post.datePublished),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...pages, ...posts];
}
