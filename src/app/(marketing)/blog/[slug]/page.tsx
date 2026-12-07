import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/seo/json-ld";
import { getBlogPost, listBlogPosts } from "@/content/blog";
import { pageMetadata } from "@/config/seo";
import { articleSchema, breadcrumbSchema } from "@/lib/seo/schema";

type Params = { slug: string };

export function generateStaticParams() {
  return listBlogPosts().map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) return { title: "Article" };
  return pageMetadata({
    title: post.title,
    description: post.description,
    path: `/blog/${post.slug}`,
  });
}

export default async function BlogPostPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) notFound();
  const related = listBlogPosts().filter((item) => item.slug !== post.slug).slice(0, 3);

  return (
    <article className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          ...breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Resources", path: "/blog" },
            { name: post.title, path: `/blog/${post.slug}` },
          ]),
        }}
      />
      <JsonLd
        data={articleSchema({
          title: post.title,
          description: post.description,
          path: `/blog/${post.slug}`,
          datePublished: post.datePublished,
        })}
      />
      <p className="text-sm text-[#9a9289]">
        <Link href="/blog" className="hover:text-[#1c1917]">
          Resources
        </Link>
        {" / "}
        {new Date(post.datePublished).toLocaleDateString("en-GH", { year: "numeric", month: "long", day: "numeric" })}
      </p>
      <h1 className="mt-4 font-display text-4xl leading-[1.12] tracking-[-0.03em] text-[#1c1917] sm:text-5xl">
        {post.title}
      </h1>
      <p className="mt-5 text-lg leading-8 text-[#6f6a64]">{post.intro}</p>
      {post.sections.map((section) => (
        <section key={section.heading} className="mt-10">
          <h2 className="text-2xl font-semibold tracking-tight text-[#1c1917]">{section.heading}</h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 48)} className="mt-3 text-base leading-7 text-[#3f3a36]">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
      <div className="mt-12 rounded-[1.4rem] bg-white p-6 ring-1 ring-black/5">
        <p className="font-semibold text-[#1c1917]">Run this as a campaign</p>
        <p className="mt-2 text-sm leading-6 text-[#6f6a64]">
          Create a ProspectAI workspace, pick a city and industry, and generate unofficial demos from verified research.{" "}
          <Link href="/register" className="font-medium text-[#e85a2a] underline-offset-4 hover:underline">
            Start a 7-day trial
          </Link>
          {" · "}
          <Link href="/how-it-works" className="font-medium text-[#1c1917] underline-offset-4 hover:underline">
            How it works
          </Link>
        </p>
      </div>
      {related.length ? (
        <aside className="mt-14">
          <h2 className="text-lg font-semibold text-[#1c1917]">More guides</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {related.map((item) => (
              <li key={item.slug}>
                <Link href={`/blog/${item.slug}`} className="font-medium text-[#3f3a36] underline-offset-4 hover:underline">
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      ) : null}
    </article>
  );
}
