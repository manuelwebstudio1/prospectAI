import { describe, expect, it } from "vitest";
import { isPrivatePath, publicPages } from "@/config/seo";
import { listBlogPosts } from "@/content/blog";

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
});
