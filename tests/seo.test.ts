import { describe, expect, it } from "vitest";
import { CANONICAL_SITE_URL, isPrivatePath, publicPages } from "@/config/seo";
import { listBlogPosts } from "@/content/blog";
import sitemap from "@/app/sitemap";

describe("public SEO surface", () => {
  it("lists only indexable marketing and auth-conversion paths", () => {
    const paths = publicPages.map((page) => page.path);
    expect(paths).toEqual(expect.arrayContaining(["/", "/features", "/pricing", "/blog", "/register"]));
    expect(paths.some((path) => isPrivatePath(path))).toBe(false);
  });

  it("keeps dashboard, admin, API, demos, and login out of the public set", () => {
    expect(isPrivatePath("/dashboard")).toBe(true);
    expect(isPrivatePath("/dashboard/agent")).toBe(true);
    expect(isPrivatePath("/admin")).toBe(true);
    expect(isPrivatePath("/api/moolre/callback")).toBe(true);
    expect(isPrivatePath("/d/demo-id")).toBe(true);
    expect(isPrivatePath("/login")).toBe(true);
    expect(isPrivatePath("/onboarding")).toBe(true);
  });

  it("publishes unique blog slugs and descriptions", () => {
    const posts = listBlogPosts();
    const slugs = posts.map((post) => post.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(posts.every((post) => post.description.length > 80 && post.sections.length >= 3)).toBe(true);
  });

  it("builds a sitemap on prospectai.live only", () => {
    const entries = sitemap();
    expect(CANONICAL_SITE_URL).toBe("https://prospectai.live");
    expect(entries.length).toBeGreaterThanOrEqual(publicPages.length + listBlogPosts().length);
    expect(entries.every((entry) => entry.url.startsWith("https://prospectai.live"))).toBe(true);
    expect(entries.some((entry) => entry.url.includes("/dashboard"))).toBe(false);
  });
});
