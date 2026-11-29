"use client";

import { createContext, useContext, useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { DemoPhoto } from "@/components/demos/demo-photo";
import { offeringsFor } from "@/components/demos/industry-offerings";
import { stockFor } from "@/components/demos/stock";
import type { DemoWebsiteRecord } from "@/services/demos/types";

const DemoNavContext = createContext<(slug: string) => void>(() => undefined);

function normalizeSlug(page: string) {
  return page === "" || page === "home" ? "home" : page;
}

function pathFor(demoId: string, slug: string) {
  return slug === "home" ? `/d/${demoId}` : `/d/${demoId}/${slug}`;
}

export function DemoSite({
  demo,
  page,
}: {
  demo: DemoWebsiteRecord;
  page: string;
}) {
  const [slug, setSlug] = useState(() => normalizeSlug(page));
  const palette = demo.palette;
  const style = {
    "--p": palette.primary,
    "--s": palette.secondary,
    "--a": palette.accent,
    "--b": palette.background,
    "--t": palette.text,
  } as CSSProperties;

  useEffect(() => {
    setSlug(normalizeSlug(page));
  }, [page]);

  useEffect(() => {
    const onPop = () => {
      const parts = window.location.pathname.split("/").filter(Boolean);
      setSlug(normalizeSlug(parts[2] ?? "home"));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function go(next: string) {
    const nextSlug = normalizeSlug(next);
    setSlug(nextSlug);
    const href = pathFor(demo.demo_id, nextSlug);
    if (window.location.pathname !== href) {
      window.history.pushState({ page: nextSlug }, "", href);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  return (
    <DemoNavContext.Provider value={go}>
      <div style={style} className="min-h-screen font-sans" data-template={demo.template_key}>
        <div className="bg-white text-[color:var(--t)]">
          <SiteHeader demo={demo} current={slug} />
          <main>
            <PageBody demo={demo} slug={slug} />
          </main>
          <SiteFooter demo={demo} />
        </div>
      </div>
    </DemoNavContext.Provider>
  );
}

function DemoLink({
  slug,
  demoId,
  className,
  style,
  children,
}: {
  slug: string;
  demoId: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const go = useContext(DemoNavContext);
  return (
    <a
      href={pathFor(demoId, slug)}
      className={className}
      style={style}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        go(slug);
      }}
    >
      {children}
    </a>
  );
}

function initials(name: string) {
  const parts = name.replace(/[^a-zA-Z0-9 ]/g, " ").split(" ").filter(Boolean);
  return ((parts[0]?.[0] ?? "C") + (parts[1]?.[0] ?? parts[0]?.[1] ?? "O")).toUpperCase();
}

function SiteHeader({ demo, current }: { demo: DemoWebsiteRecord; current: string }) {
  const contactSlug = contactSlugFor(demo);
  const links = demo.pages.filter((item) => item.slug !== "home");
  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-white/90 backdrop-blur-xl">
      {demo.content.phone || shortLocation(demo) ? (
        <div className="hidden border-b border-black/5 bg-[#111] text-[11px] text-white/70 sm:block">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2">
            <p>{shortLocation(demo) ?? industryLabel(demo)}</p>
            <div className="flex items-center gap-4">
              {demo.content.phone ? <a href={telHref(demo.content.phone)} className="hover:text-white">{demo.content.phone}</a> : null}
              {demo.content.email ? <a href={`mailto:${demo.content.email}`} className="hover:text-white">{demo.content.email}</a> : null}
            </div>
          </div>
        </div>
      ) : null}
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3.5">
        <DemoLink slug="home" demoId={demo.demo_id} className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white" style={{ background: "var(--p)" }}>
            {initials(demo.business_name)}
          </span>
          <span className="truncate text-[15px] font-semibold tracking-tight">{demo.business_name}</span>
        </DemoLink>
        <nav className="hidden min-w-0 flex-1 items-center justify-center gap-1 lg:flex">
          <DemoLink
            slug="home"
            demoId={demo.demo_id}
            className={`rounded-full px-3 py-1.5 text-sm ${current === "home" ? "font-semibold text-[color:var(--p)]" : "text-neutral-600 hover:text-neutral-950"}`}
          >
            Home
          </DemoLink>
          {links.map((item) => (
            <DemoLink
              key={item.slug}
              slug={item.slug}
              demoId={demo.demo_id}
              className={`rounded-full px-3 py-1.5 text-sm ${current === item.slug ? "font-semibold text-[color:var(--p)]" : "text-neutral-600 hover:text-neutral-950"}`}
            >
              {item.title}
            </DemoLink>
          ))}
        </nav>
        <DemoLink
          slug={contactSlug}
          demoId={demo.demo_id}
          className="ml-auto rounded-full px-4 py-2 text-sm font-semibold text-white shadow-sm lg:ml-0"
          style={{ background: "var(--p)" }}
        >
          {demo.content.cta || "Get in touch"}
        </DemoLink>
      </div>
      <nav className="flex gap-1 overflow-x-auto px-4 pb-3 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden">
        <DemoLink slug="home" demoId={demo.demo_id} className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${current === "home" ? "bg-neutral-900 text-white" : "bg-neutral-100"}`}>
          Home
        </DemoLink>
        {links.map((item) => (
          <DemoLink
            key={item.slug}
            slug={item.slug}
            demoId={demo.demo_id}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${current === item.slug ? "bg-neutral-900 text-white" : "bg-neutral-100"}`}
          >
            {item.title}
          </DemoLink>
        ))}
      </nav>
    </header>
  );
}

function PageBody({ demo, slug }: { demo: DemoWebsiteRecord; slug: string }) {
  if (slug === "home") return <HomePage demo={demo} />;
  if (slug === "contact" || slug === "booking" || slug === "reservations" || slug === "admissions") {
    return <ContactPage demo={demo} title={demo.pages.find((p) => p.slug === slug)?.title ?? "Contact"} />;
  }
  if (slug === "about") return <AboutPage demo={demo} />;
  if (slug === "projects" || slug === "gallery" || slug === "listings" || slug === "shop") {
    return <ProjectsPage demo={demo} />;
  }
  if (slug === "services" || slug === "menu" || slug === "programs" || slug === "rooms") {
    return <ServicesPage demo={demo} />;
  }
  return <InnerPage demo={demo} slug={slug} />;
}

function HomePage({ demo }: { demo: DemoWebsiteRecord }) {
  const photos = stockFor(demo.template_key);
  const location = shortLocation(demo);
  return (
    <>
      <section className="relative min-h-[86vh] text-white">
        <DemoPhoto src={photos.hero} alt="" className="absolute inset-0 min-h-[86vh]" priority />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-black/20" />
        <div className="relative mx-auto flex min-h-[86vh] max-w-6xl flex-col justify-end px-4 pb-20 pt-32">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-white/70">
            {industryLabel(demo)}
            {location ? `  ·  ${location}` : ""}
          </p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight md:text-6xl">{demo.business_name}</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-white/80 md:text-lg">{heroLine(demo)}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <DemoLink
              slug={contactSlugFor(demo)}
              demoId={demo.demo_id}
              className="inline-flex rounded-full px-6 py-3 text-sm font-semibold text-white"
              style={{ background: "var(--p)" }}
            >
              Request a quote
            </DemoLink>
            {demo.content.phone ? (
              <a href={telHref(demo.content.phone)} className="inline-flex rounded-full border border-white/30 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">
                Call {demo.content.phone}
              </a>
            ) : null}
          </div>
        </div>
      </section>

      <section className="border-b bg-neutral-50">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
          {valueProps(demo).map((item) => (
            <div key={item.title}>
              <p className="text-sm font-semibold">{item.title}</p>
              <p className="mt-2 text-sm leading-6 text-neutral-600">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 md:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--p)" }}>About us</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">Built for {location ?? "your next project"}</h2>
          <p className="mt-5 text-base leading-8 text-neutral-600">{aboutCopy(demo)}</p>
          <DemoLink slug="about" demoId={demo.demo_id} className="mt-6 inline-flex text-sm font-semibold" style={{ color: "var(--p)" }}>
            Learn more →
          </DemoLink>
        </div>
        <DemoPhoto src={photos.gallery[0]} alt="" className="h-[22rem] rounded-[28px] md:h-[28rem]" />
      </section>

      <ServicesBlock demo={demo} />
      <ProjectGallery demo={demo} />

      <section className="px-4 py-20 text-white" style={{ background: "var(--s)" }}>
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">Let’s start your project</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">
              Tell us what you need. {demo.business_name} will follow up with a clear next step.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <DemoLink slug={contactSlugFor(demo)} demoId={demo.demo_id} className="inline-flex rounded-full px-6 py-3 text-sm font-semibold text-white" style={{ background: "var(--p)" }}>
              Get a quote
            </DemoLink>
            {demo.content.phone ? (
              <a href={waHref(demo.content.phone)} className="inline-flex rounded-full border border-white/25 px-6 py-3 text-sm font-semibold" target="_blank" rel="noreferrer">
                WhatsApp
              </a>
            ) : null}
          </div>
        </div>
      </section>
    </>
  );
}

function ServicesBlock({ demo }: { demo: DemoWebsiteRecord }) {
  const items = demo.content.services.length
    ? demo.content.services.map((title) => ({ title, summary: `Professional ${title.toLowerCase()} delivered with care.` }))
    : offeringsFor(demo.template_key);
  const heading = demo.template_key === "restaurant" ? "Menu highlights" : demo.template_key === "school" ? "Programmes" : "What we do";
  return (
    <section className="bg-neutral-50 py-20">
      <div className="mx-auto max-w-6xl px-4">
        <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--p)" }}>Services</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">{heading}</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item.title} className="rounded-3xl border border-black/5 bg-white p-7 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <div className="mb-5 h-1.5 w-8 rounded-full" style={{ background: "var(--p)" }} />
              <h3 className="text-lg font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-6 text-neutral-600">{item.summary}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProjectGallery({ demo }: { demo: DemoWebsiteRecord }) {
  const photos = stockFor(demo.template_key);
  return (
    <section className="py-20">
      <div className="mx-auto max-w-6xl px-4">
        <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--p)" }}>Portfolio</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">Our work</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.gallery.slice(0, 6).map((src, index) => (
            <DemoPhoto key={src} src={src} alt="" className={index === 0 ? "h-72 rounded-[28px] sm:col-span-2 lg:h-80" : "h-64 rounded-[28px]"} />
          ))}
        </div>
      </div>
    </section>
  );
}

function ServicesPage({ demo }: { demo: DemoWebsiteRecord }) {
  const photos = stockFor(demo.template_key);
  return (
    <>
      <section className="relative h-[38vh] min-h-64 overflow-hidden text-white">
        <DemoPhoto src={photos.gallery[1] ?? photos.hero} alt="" className="absolute inset-0 h-full" />
        <div className="absolute inset-0 bg-black/50" />
        <div className="relative mx-auto flex h-full max-w-6xl items-end px-4 pb-10">
          <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">Services</h1>
        </div>
      </section>
      <ServicesBlock demo={demo} />
    </>
  );
}

function ProjectsPage({ demo }: { demo: DemoWebsiteRecord }) {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pt-16">
        <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--p)" }}>Portfolio</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight md:text-5xl">Projects</h1>
        <p className="mt-4 max-w-2xl text-neutral-600">A look at the kind of work {demo.business_name} is set up to deliver.</p>
      </section>
      <ProjectGallery demo={demo} />
    </>
  );
}

function AboutPage({ demo }: { demo: DemoWebsiteRecord }) {
  const photos = stockFor(demo.template_key);
  return (
    <section className="mx-auto grid max-w-6xl gap-12 px-4 py-20 md:grid-cols-2 md:items-center">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--p)" }}>Our story</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">About {demo.business_name}</h1>
        <p className="mt-6 text-base leading-8 text-neutral-600">{aboutCopy(demo)}</p>
        {demo.content.address ? <p className="mt-6 text-sm text-neutral-500">{demo.content.address}</p> : null}
      </div>
      <DemoPhoto src={photos.gallery[0]} alt="" className="h-[28rem] rounded-[28px]" />
    </section>
  );
}

function InnerPage({ demo, slug }: { demo: DemoWebsiteRecord; slug: string }) {
  const page = demo.pages.find((item) => item.slug === slug);
  const photos = stockFor(demo.template_key);
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <h1 className="text-4xl font-semibold tracking-tight">{page?.title ?? slug}</h1>
      <p className="mt-4 max-w-2xl text-neutral-600">{page?.purpose}</p>
      <DemoPhoto src={photos.hero} alt="" className="mt-10 h-72 rounded-[28px]" />
    </section>
  );
}

function ContactPage({ demo, title }: { demo: DemoWebsiteRecord; title: string }) {
  return (
    <section className="mx-auto grid max-w-6xl gap-12 px-4 py-20 md:grid-cols-2">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: "var(--p)" }}>Contact</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-4 max-w-md text-neutral-600">Share a few details and we’ll come back to you with a clear next step.</p>
        <dl className="mt-10 space-y-5 text-sm">
          {demo.content.phone ? (
            <div>
              <dt className="text-xs uppercase tracking-[0.16em] text-neutral-400">Phone</dt>
              <dd className="mt-1 font-medium"><a href={telHref(demo.content.phone)}>{demo.content.phone}</a></dd>
            </div>
          ) : null}
          {demo.content.email ? (
            <div>
              <dt className="text-xs uppercase tracking-[0.16em] text-neutral-400">Email</dt>
              <dd className="mt-1 font-medium"><a href={`mailto:${demo.content.email}`}>{demo.content.email}</a></dd>
            </div>
          ) : null}
          {demo.content.address || demo.content.location ? (
            <div>
              <dt className="text-xs uppercase tracking-[0.16em] text-neutral-400">Address</dt>
              <dd className="mt-1 font-medium">{demo.content.address ?? demo.content.location}</dd>
            </div>
          ) : null}
        </dl>
      </div>
      <form
        className="space-y-3 rounded-[28px] border border-black/5 bg-neutral-50 p-7"
        onSubmit={(event) => {
          event.preventDefault();
          window.alert("Thank you. We’ll get back to you shortly.");
        }}
      >
        <input className="h-12 w-full rounded-2xl border border-black/10 bg-white px-4 text-sm" placeholder="Your name" required />
        <input className="h-12 w-full rounded-2xl border border-black/10 bg-white px-4 text-sm" placeholder="Email" type="email" required />
        <input className="h-12 w-full rounded-2xl border border-black/10 bg-white px-4 text-sm" placeholder="Phone" />
        <textarea className="min-h-32 w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-sm" placeholder="Tell us about the project" />
        <button type="submit" className="h-12 w-full rounded-full text-sm font-semibold text-white" style={{ background: "var(--p)" }}>
          Send message
        </button>
      </form>
    </section>
  );
}

function SiteFooter({ demo }: { demo: DemoWebsiteRecord }) {
  const year = new Date().getFullYear();
  const links = demo.pages.filter((item) => item.slug !== "home");
  return (
    <footer className="bg-[#0f0f0f] text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg text-xs font-bold" style={{ background: "var(--p)" }}>
              {initials(demo.business_name)}
            </span>
            <p className="text-lg font-semibold">{demo.business_name}</p>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-6 text-white/60">{heroLine(demo)}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/40">Explore</p>
          <ul className="mt-4 space-y-2 text-sm text-white/75">
            <li>
              <DemoLink slug="home" demoId={demo.demo_id} className="hover:text-white">Home</DemoLink>
            </li>
            {links.map((item) => (
              <li key={item.slug}>
                <DemoLink slug={item.slug} demoId={demo.demo_id} className="hover:text-white">
                  {item.title}
                </DemoLink>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/40">Contact</p>
          <ul className="mt-4 space-y-2 text-sm text-white/75">
            {demo.content.phone ? <li><a href={telHref(demo.content.phone)} className="hover:text-white">{demo.content.phone}</a></li> : null}
            {demo.content.email ? <li><a href={`mailto:${demo.content.email}`} className="hover:text-white">{demo.content.email}</a></li> : null}
            {shortLocation(demo) ? <li>{shortLocation(demo)}</li> : null}
            {demo.content.phone ? (
              <li>
                <a href={waHref(demo.content.phone)} className="hover:text-white" target="_blank" rel="noreferrer">WhatsApp</a>
              </li>
            ) : null}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-white/40">
          <p>© {year} {demo.business_name}. All rights reserved.</p>
          <p>{shortLocation(demo) ?? industryLabel(demo)}</p>
        </div>
      </div>
    </footer>
  );
}

function contactSlugFor(demo: DemoWebsiteRecord) {
  const page = demo.pages.find((item) => ["contact", "booking", "reservations", "admissions"].includes(item.slug));
  return page?.slug && page.slug !== "home" ? page.slug : "contact";
}

function industryLabel(demo: DemoWebsiteRecord) {
  if (demo.template_key === "construction") return "Construction";
  if (demo.industry) return demo.industry.replace(/companies$/i, "").trim();
  return "Professional services";
}

function shortLocation(demo: DemoWebsiteRecord) {
  const raw = demo.content.location ?? demo.content.address;
  if (!raw) return null;
  if (/accra/i.test(raw)) return "Accra, Ghana";
  if (/kumasi/i.test(raw)) return "Kumasi, Ghana";
  if (/tamale/i.test(raw)) return "Tamale, Ghana";
  if (/takoradi|sekondi/i.test(raw)) return "Takoradi, Ghana";
  if (/ghana/i.test(raw)) return "Ghana";
  const parts = raw.split(",").map((part) => part.trim()).filter(Boolean);
  return parts.slice(-3).join(", ");
}

function heroLine(demo: DemoWebsiteRecord) {
  const loc = shortLocation(demo);
  const industry = industryLabel(demo).toLowerCase();
  if (loc) return `Quality ${industry} in ${loc}. Reliable delivery, clear communication, and work you can stand behind.`;
  return `Quality ${industry} with reliable delivery and clear communication.`;
}

function aboutCopy(demo: DemoWebsiteRecord) {
  const loc = shortLocation(demo);
  const cleaned = demo.content.about
    .replace(/\s*Only public records are shown on this preview\.?/gi, "")
    .replace(/\s*This preview uses public records only\.?/gi, "")
    .replace(/\s*A fuller company story has not been verified, so it is not shown here\.?/gi, "")
    .replace(/\s*This page is an unofficial demonstration[^.]*\./gi, "")
    .trim();
  if (cleaned && cleaned.length > 40 && !/listed in/i.test(cleaned)) return cleaned;
  return `${demo.business_name} is a ${industryLabel(demo).toLowerCase()} company${loc ? ` based in ${loc}` : ""}. We help clients plan, build and finish work with a professional team and a straightforward process from first call to handover.`;
}

function valueProps(demo: DemoWebsiteRecord) {
  if (demo.template_key === "construction") {
    return [
      { title: "On-site delivery", body: "From groundworks to finishing, projects are run with a clear programme and accountable supervision." },
      { title: "Local knowledge", body: `${shortLocation(demo) ?? "Ghana"} teams who understand materials, labour and the realities of getting work done.` },
      { title: "Clear communication", body: "One point of contact, honest timelines, and updates you can act on." },
    ];
  }
  return [
    { title: "Professional service", body: "A polished experience from the first enquiry through delivery." },
    { title: "Local presence", body: shortLocation(demo) ? `Proudly serving clients in ${shortLocation(demo)}.` : "Close enough to show up when it matters." },
    { title: "Easy to reach", body: "Call, WhatsApp or send a message — we respond with a clear next step." },
  ];
}

function telHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const intl = digits.startsWith("0") ? `233${digits.slice(1)}` : digits;
  return `tel:+${intl}`;
}

function waHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const intl = digits.startsWith("0") ? `233${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}`;
}
