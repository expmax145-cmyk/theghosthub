"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ShowcaseData, ShowcaseProject } from "@/lib/showcase";
import { KIND_ACTION, KIND_LABEL, categoryColor, kindOf, tileHref } from "@/lib/kind";
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import { cx } from "@/lib/utils";
import { goTo, setPaletteProjects, surpriseHref } from "@/lib/palette";
import Intro from "./Intro";
import Mascot from "./Mascot";
import Constellation from "./Constellation";
import ComingSoon from "./ComingSoon";
import AskWisp from "./AskWisp";
import Typewriter from "./Typewriter";

type Sort = "recent" | "newest" | "oldest" | "name";

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "•";

/** Hover preview: a short muted video if one is uploaded, otherwise a slideshow of the screenshots. */
function Preview({ p }: { p: ShowcaseProject }) {
  const video = p.videos.find((v) => v.url)?.url ?? null;
  const frames = useMemo(() => [...new Set((p.screenshots.length ? p.screenshots.map((s) => s.url) : [p.thumb]).filter(Boolean) as string[])], [p]);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (video || frames.length < 2) return;
    const t = window.setInterval(() => setI((n) => (n + 1) % frames.length), 900);
    return () => window.clearInterval(t);
  }, [video, frames]);
  if (video) return <video src={video} autoPlay muted loop playsInline preload="auto" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />;
  if (frames.length < 2) return null;
  return (
    <>
      {frames.map((f, k) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={f} src={f} alt="" aria-hidden="true" className={cx("absolute inset-0 h-full w-full object-cover transition-opacity duration-300", k === i ? "opacity-100" : "opacity-0")} />
      ))}
    </>
  );
}

function Tile({ p, index }: { p: ShowcaseProject; index: number }) {
  const [active, setActive] = useState(false);
  const kind = kindOf(p);
  const href = tileHref(p);
  const hasDetails = href !== `/p/${p.slug}`;
  const tint = categoryColor(p.category);
  const isNew = Date.now() - +new Date(p.created_on) < 14 * 86400000;
  const reduce = useRef(false);
  useEffect(() => { reduce.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }, []);
  const on = () => { if (!reduce.current) setActive(true); };
  const off = () => setActive(false);
  const spot = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
    e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 7}deg`);
    e.currentTarget.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 7}deg`);
  };
  const flat = (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.setProperty("--rx", "0deg"); e.currentTarget.style.setProperty("--ry", "0deg"); };

  const shot = p.screenshots.find((x) => x.url)?.url ?? null;
  const cover = shot ?? p.thumb;
  return (
    <article
      className="rise tile group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface"
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms`, ["--tint" as string]: tint }}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") on(); }}
      onPointerMove={spot}
      onPointerLeave={(e) => { off(); flat(e); }}
      onFocus={on}
      onBlur={off}
    >
      {/* Landscape cover: the home screen of the site or app (like a store listing). */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-raised">
        <div className="tile-art absolute inset-0">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
          ) : (
            <div className="flex h-full w-full items-center justify-center" style={{ background: `radial-gradient(120% 120% at 20% 8%, color-mix(in srgb, ${tint} 55%, #06101c), #06101c 75%)` }}>
              <span className="font-display text-5xl text-white/85 sm:text-6xl">{initials(p.name)}</span>
            </div>
          )}
          {active && <Preview p={p} />}
        </div>
        <span className="pointer-events-none absolute left-2.5 top-2.5 flex items-center gap-1.5">
          <span className="rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-white backdrop-blur-md">{KIND_LABEL[kind]}</span>
          {isNew && <span className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-black" style={{ background: tint }}>New</span>}
        </span>
      </div>
      {/* Icon, name and category below the cover. */}
      <div className="flex items-center gap-3 p-3.5">
        {p.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.thumb} alt="" loading="lazy" decoding="async" className="h-12 w-12 shrink-0 rounded-[14px] border border-line bg-raised object-cover" />
        ) : (
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] font-display text-lg text-white" style={{ background: `linear-gradient(135deg, ${tint}, color-mix(in srgb, ${tint} 40%, #06101c))` }} aria-hidden="true">{initials(p.name)}</span>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-base leading-tight text-text sm:text-[17px]">{p.name}</h3>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: tint }} aria-hidden="true" />{p.category}
          </p>
        </div>
        <span className="pointer-events-none shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold text-black shadow-md" style={{ background: tint }}>{KIND_ACTION[kind]}</span>
      </div>
      {href.startsWith("/go/") ? (
        // Plain anchor: this is a server redirect to another site, not an app route, so it must not be prefetched or client-routed.
        <a href={href} className="absolute inset-0 z-10" aria-label={`${KIND_ACTION[kind].replace(/ .$/, "")} ${p.name}`}><span className="sr-only">{p.name}</span></a>
      ) : (
        <Link href={href} prefetch={false} className="absolute inset-0 z-10" aria-label={`${KIND_ACTION[kind].replace(/ .$/, "")} ${p.name}`}><span className="sr-only">{p.name}</span></Link>
      )}
      {hasDetails && (
        <Link href={`/p/${p.slug}`} prefetch={false} className="absolute right-2.5 top-2.5 z-20 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-white backdrop-blur-md hover:bg-black/75 focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">Details</Link>
      )}
    </article>
  );
}

export default function Showcase({ data }: { data: ShowcaseData }) {
  const { projects, profile } = data;
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [tech, setTech] = useState("");
  const [sort, setSort] = useState<Sort>("recent");

  // /?cat=<name> pre-selects a category (used by breadcrumbs on project pages).
  useEffect(() => {
    const c = new URLSearchParams(window.location.search).get("cat");
    if (c && projects.some((p) => p.category === c)) setCat(c);
  }, [projects]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    projects.forEach((p) => counts.set(p.category, (counts.get(p.category) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [projects]);
  const techs = useMemo(() => [...new Set(projects.flatMap((p) => p.technologies))].sort((a, b) => a.localeCompare(b)), [projects]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = projects.filter((p) => {
      if (cat !== "All" && p.category !== cat) return false;
      if (tech && !p.technologies.includes(tech)) return false;
      return !needle || [p.name, p.short_description, p.category, ...p.technologies, ...p.tags].join(" ").toLowerCase().includes(needle);
    });
    return [...list].sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name)
        : sort === "oldest" ? +new Date(a.created_on) - +new Date(b.created_on)
        : sort === "newest" ? +new Date(b.created_on) - +new Date(a.created_on)
        : +new Date(b.updated_at) - +new Date(a.updated_at));
  }, [projects, q, cat, tech, sort]);

  const filtersActive = Boolean(q || tech || cat !== "All" || sort !== "recent");
  const reset = () => { setQ(""); setCat("All"); setTech(""); setSort("recent"); };
  // Featured projects get the big tiles, but only in the default view and only the first two.
  const name = profile?.display_name ?? "Ghost Hub";

  const kindCounts = useMemo(() => {
    const c = { game: 0, app: 0, website: 0, project: 0 };
    projects.forEach((p) => { c[kindOf(p)]++; });
    return c;
  }, [projects]);
  const stats = [
    { n: projects.length, label: projects.length === 1 ? "creation" : "creations" },
    { n: kindCounts.game, label: kindCounts.game === 1 ? "game" : "games" },
    { n: kindCounts.app, label: kindCounts.app === 1 ? "Android app" : "Android apps" },
    { n: kindCounts.website, label: kindCounts.website === 1 ? "website" : "websites" },
  ].filter((x) => x.n > 0);
  useEffect(() => {
    setPaletteProjects(projects.map((p) => ({ name: p.name, category: p.category, href: tileHref(p), hint: `${KIND_LABEL[kindOf(p)]} · ${p.category}` })));
    return () => setPaletteProjects([]);
  }, [projects]);
  const [searchFocus, setSearchFocus] = useState(false);
  const say = q.trim() ? (filtered.length ? `Found ${filtered.length} for “${q.trim().slice(0, 24)}”` : `No “${q.trim().slice(0, 24)}” yet…`) : searchFocus ? "Type anything. I'll look." : undefined;
  const latest = useMemo(() => [...projects].sort((a, b) => +new Date(b.created_on) - +new Date(a.created_on))[0], [projects]);
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && t && !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !t.isContentEditable) { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  const headline = profile?.headline?.trim();

  return (
    <div className="min-h-dvh">
      <Intro />
      <SiteHeader wide />
      <main id="main">
        <section className="relative isolate overflow-hidden border-b border-line/60" aria-label="Introduction">
          <div className="aurora" aria-hidden="true" />
          <Constellation />
          <div className="relative mx-auto max-w-[1500px] px-4 pb-6 pt-7 sm:px-6 sm:pb-8 sm:pt-10">
            <Mascot say={say} className="absolute right-4 top-3 z-10 h-16 w-14 sm:right-10 sm:top-8 sm:h-44 sm:w-40 lg:right-16 lg:h-52 lg:w-48" />
            <p className="rise hidden items-center gap-2 sm:inline-flex rounded-full border border-line bg-surface/60 px-3 py-1 text-xs font-medium text-muted backdrop-blur">
              <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-leaf opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-leaf" /></span>
              Live &middot; hover a tile to preview<span className="hidden sm:contents"> &middot; press <kbd className="kbd">Ctrl K</kbd></span>
            </p>
            <h1 className="rise mt-3 max-w-4xl font-display text-[2rem] font-bold leading-[1.04] tracking-tight sm:text-5xl lg:text-[3.4rem]" style={{ animationDelay: "60ms" }}>
              {headline ? headline : <>Games, apps &amp; <span className="grad-text">experiments</span>, all in one place.</>}
            </h1>
            <div className="rise mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" style={{ animationDelay: "120ms" }}>
              <div className="max-w-xl">
                <p className="text-[15px] leading-relaxed text-muted sm:text-base">Play in the browser, install on Android, or visit the live sites. Made by {name}.</p>
                <p className="mt-2 text-sm text-muted sm:text-[15px]">Made for <Typewriter words={["people who love games", "tiny apps with big ideas", "weird little experiments", "late-night ideas", "curious humans"]} /></p>
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <AskWisp />
                    {projects.length > 0 && <button type="button" className="btn btn-primary btn-sm" onClick={() => { const h = surpriseHref(); if (h) goTo(h); }}>Surprise me ✦</button>}
                    {latest && <a href={tileHref(latest)} className="inline-flex max-w-full items-center gap-2 truncate rounded-full border border-line bg-surface/60 px-3 py-1.5 text-xs text-muted backdrop-blur hover:border-accent/50 hover:text-text"><span className="rounded-full bg-accent px-1.5 py-px text-[10px] font-bold uppercase text-accent-ink">Latest</span><span className="truncate">{latest.name}</span></a>}
                </div>
              </div>
              {stats.length > 0 && (
                <dl className="flex flex-wrap gap-x-6 gap-y-2">
                  {stats.map((x) => (
                    <div key={x.label} className="flex items-baseline gap-1.5"><dd className="font-display text-2xl font-bold tabular-nums">{x.n}</dd><dt className="text-sm text-muted">{x.label}</dt></div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        </section>

        <div className="border-b border-line/60 py-3" aria-label="What lives here">
          <div className="marquee">
            {[0, 1].map((k) => (
              <ul key={k} className="marquee-track" aria-hidden={k === 1}>
                {(categories.length ? categories.map(([c]) => c) : ["Games", "Android apps", "Websites", "AI experiments", "Prototypes"]).concat(["Play", "Install", "Visit", "Explore"]).map((t) => (
                  <li key={t} className="chip pointer-events-none" style={{ ["--tint" as string]: categoryColor(t) }}>{t}</li>
                ))}
              </ul>
            ))}
          </div>
        </div>

        {!data.configured ? (
          <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6"><div className="card p-6 sm:p-8">
            <h2 className="font-display text-2xl">Setup needed</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">The database connection is not configured yet. Add the Supabase URL and publishable key to the environment (see <code className="text-text">.env.example</code>), then reload.</p>
          </div></section>
        ) : data.error ? (
          <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6"><p className="card p-6 text-sm text-muted" role="alert">{data.error}</p></section>
        ) : (
          <>
            <div id={projects.length ? "work" : undefined} className={cx("under-header sticky z-10 scroll-mt-14 border-b border-line/70 bg-ink/80 backdrop-blur-xl", projects.length === 0 && "hidden")}>
              <div className="mx-auto max-w-[1500px] space-y-3 px-4 py-3 sm:px-6">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative sm:flex-1">
                    <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-faint" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                    <input ref={searchRef} className="field !rounded-full pl-11 pr-14" onFocus={() => setSearchFocus(true)} onBlur={() => setSearchFocus(false)} type="search" placeholder="Search games, apps and websites…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
                    {!q && <kbd className="kbd pointer-events-none absolute right-3.5 top-1/2 hidden -translate-y-1/2 sm:block" aria-hidden="true">/</kbd>}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:contents">
                  <select className="field sm:w-44" value={tech} onChange={(e) => setTech(e.target.value)} aria-label="Filter by technology">
                    <option value="">All technologies</option>
                    {techs.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <select className="field sm:w-44" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
                    <option value="recent">Recently updated</option>
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="name">Name A–Z</option>
                  </select>
                  </div>
                </div>
                <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Categories">
                  <button className="chip" aria-pressed={cat === "All"} onClick={() => setCat("All")}>All <span className="text-faint">{projects.length}</span></button>
                  {categories.map(([c, n]) => <button key={c} className="chip" style={{ ["--tint" as string]: categoryColor(c) }} aria-pressed={cat === c} onClick={() => setCat(c)}>{c} <span className="text-faint">{n}</span></button>)}
                  {filtersActive && <button className="chip !text-accent" onClick={reset}>Reset filters</button>}
                </div>
              </div>
            </div>

            <section className="mx-auto max-w-[1500px] px-4 pb-20 pt-6 sm:px-6" aria-label="Creations">
              {projects.length === 0 ? (
                <div id="work" className="scroll-mt-20"><ComingSoon /></div>
              ) : filtered.length === 0 ? (
                <div className="card p-12 text-center"><p className="font-display text-2xl">No matches.</p><p className="mt-1 text-sm text-muted">Nothing matches that. Try fewer words or reset the filters.</p><button className="btn btn-ghost btn-sm mt-4" onClick={reset}>Reset filters</button></div>
              ) : (
                <>
                  <p className="sr-only" aria-live="polite">{filtered.length} {filtered.length === 1 ? "result" : "results"}</p>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3 2xl:grid-cols-4">
                    {filtered.map((p, i) => <Tile key={p.id} p={p} index={i} />)}
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </main>
      <SiteFooter owner={name} wide />
    </div>
  );
}
