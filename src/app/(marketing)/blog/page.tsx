import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/marketing/page-intro";
import { JsonLd } from "@/components/seo/json-ld";
import { listBlogPosts } from "@/content/blog";
import { pageMetadata } from "@/config/seo";
import { breadcrumbSchema } from "@/lib/seo/schema";

export const metadata: Metadata = pageMetadata({
  title: "Resources – Business Discovery and Website Client Guides",
  description:
    "Practical guides on finding businesses without websites, AI lead generation, and how web developers in Ghana can win more website clients.",
  path: "/blog",
});

export default function BlogIndexPage() {
  const posts = listBlogPosts();
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          ...breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Resources", path: "/blog" },
          ]),
        }}
      />
      <PageIntro
        eyebrow="Resources"
        title={
          <>
            Guides for finding website <em className="italic">clients</em>
          </>
        }
        description="Short, practical articles on business discovery, AI website generation, and client acquisition. No invented case studies."
      />
      <ul className="mt-14 space-y-5">
        {posts.map((post) => (
          <li key={post.slug}>
            <article className="marketing-card relative z-0 p-6 transition duration-300 ease-out hover:z-10 hover:-translate-y-4 hover:scale-[1.04] hover:shadow-xl">
              <p className="text-xs uppercase tracking-[0.16em] text-[#9a9289]">
                {new Date(post.datePublished).toLocaleDateString("en-GH", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
              <h2 className="mt-2 text-xl font-semibold text-[#1c1917]">
                <Link href={`/blog/${post.slug}`} className="hover:text-[#e85a2a]">
                  {post.title}
                </Link>
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#6f6a64]">{post.description}</p>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
