import type { MetadataRoute } from "next";
import { listBlogPosts } from "@/content/blog";
import { absoluteUrl, publicPages } from "@/config/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = publicPages.map((page) => ({
    url: absoluteUrl(page.path),
    lastModified: new Date(),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));

  const posts = listBlogPosts().map((post) => ({
    url: absoluteUrl(`/blog/${post.slug}`),
    lastModified: new Date(post.datePublished),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...pages, ...posts];
}
