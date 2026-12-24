"use client";

import { NewTab } from "@/components/arrows";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { MotionToggle } from "@/components/motion-toggle";
import { Sheet } from "@/components/sheet";
import { useSlidingHighlight } from "@/components/sliding-highlight";
import { SITE } from "@/lib/site-config";
import { COMES, OPENS, lowest } from "@/lib/skyline/strip";

const SECTIONS = [
  { id: "activity", label: "Activity", what: "A year of days, live from GitHub" },
  { id: "work", label: "Work", what: "Eight products, all in production" },
  { id: "method", label: "Method", what: "What stops an agent’s mistakes" },
  { id: "stack", label: "Stack", what: "What they run on" },
];

/** Past this scroll offset (px) the bar gets its plate, and where the hero's name scrolls with the page before it runs under it. */
const PLATE_AFTER = 120;
const PLATE_SOON = 24;

type Stop = { slug: string; name: string };

/**
 * Whether a section is the one being read, or has been: once its title has
 * come up, where it does that while the section before still stands (--lap
 * and --when in app/styles/scene.css), as the city turns to it, where words
 * pass under a strip of that (`strip` is its height), and else halfway in.
 */
function reached(section: HTMLElement, strip: number): boolean {
  const last = section.querySelector("[data-world-sign]");
  const words = section.closest("[data-world-strip]") ? section : last;
  if (strip && words) return words.getBoundingClientRect().top < lowest(window.innerHeight, strip) * (last ? OPENS : COMES);
  const style = getComputedStyle(section);
  const [air, lap, when] = ["--air", "--lap", "--when"].map((name) => Number(style.getPropertyValue(name)));
  const way = window.innerHeight * (1 - (air * lap) / 100);
  return section.getBoundingClientRect().top < way * (1 - (air ? when + 0.06 : 0.5));
}

/**
 * Resizable Navbar, adapted from Aceternity UI
 * (ui.aceternity.com/components/resizable-navbar) without `motion`: a
 * bare line of type at the top that closes up over an opaque plate once the
 * page scrolls (data-scrolled drives the CSS transitions, app/styles/
 * header.css), with a highlight that glides between links and rests on the
 * section being read. A hairline along the plate fills with scroll progress.
 *
 * On a phone one button takes the links' place. It says where the visitor
 * is and opens every section and product.
 */
export function SiteHeader({ stops }: { stops: Stop[] }) {
  // Off the front page (the brief, the 404) its sections are elsewhere.
  const home = usePathname() === "/" ? "" : "/";
  const header = useRef<HTMLElement>(null);
  const [now, setNow] = useState("");
  const { container, highlight, onPointerOver, onPointerLeave, rest } =
    useSlidingHighlight<HTMLElement>("a:not([data-plain])");

  /** Every place on the page in order: what the phone's button calls it, and the link that stands for it. */
  const places = useMemo(() => {
    const [activity, work, ...later] = SECTIONS.map(({ id, label }) => ({ id, label, link: id }));
    const products = stops.map(({ slug, name }) => ({ id: slug, label: name, link: "work" }));
    return [activity, work, ...products, ...later, { id: "contact", label: "Contact", link: "" }];
  }, [stops]);

  useEffect(() => {
    const el = header.current;
    const nav = container.current;
    if (!el || !nav) return;
    const found = places.flatMap((place) => {
      const section = document.getElementById(place.id);
      return section ? [{ ...place, section, a: nav.querySelector<HTMLAnchorElement>(`a[href$="#${place.link}"]:not([data-plain])`) }] : [];
    });
    let frame = 0;
    let current: HTMLAnchorElement | null = null;
    const sync = () => {
      frame = 0;
      const name = document.querySelector("[data-world-name]");
      const soon = window.scrollY > PLATE_SOON && name && getComputedStyle(name).position !== "fixed";
      el.dataset.scrolled = String(window.scrollY > PLATE_AFTER || Boolean(soon));
      const strip = document.querySelector<HTMLElement>("[data-world-shield]")?.offsetHeight ?? 0;
      const at = found.findLast(({ section }) => reached(section, strip));
      setNow(at?.label ?? "");
      const next = at?.link ? at.a : null;
      if (next === current) return;
      current?.removeAttribute("aria-current");
      next?.setAttribute("aria-current", "location");
      current = next;
      rest(next?.offsetParent ? next : null);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    const onResize = () => {
      const { clientWidth, dataset } = document.documentElement;
      dataset.bar = window.innerWidth > clientWidth ? "wide" : "none";
      onScroll();
    };
    onResize();
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [container, rest, home, places]);

  return (
    <header ref={header} data-scrolled="false" className="site-header">
      <div className="site-bar">
        <span aria-hidden className="site-plate" />
        <a href={`${home}#top`} className="display site-mark">
          {SITE.name}
        </a>
        <nav ref={container} aria-label="Site" className="site-nav" onPointerOver={onPointerOver} onPointerLeave={onPointerLeave}>
          <span ref={highlight} aria-hidden className="slide-hl border border-accent/20 bg-accent-soft" />
          <ul className="site-links">
            {SECTIONS.map(({ id, label }) => (
              <li key={id}>
                <a href={`${home}#${id}`}>{label}</a>
              </li>
            ))}
            <li>
              <a href={SITE.githubUrl} target="_blank" rel="noopener noreferrer">
                GitHub
                <NewTab />
              </a>
            </li>
            <li>
              <MotionToggle />
            </li>
          </ul>
          <Sheet
            low
            id="sections"
            title="Go to"
            openerClass="site-now"
            openerLabel={now ? `${now}: all sections` : "Menu: all sections"}
            opener={
              <>
                <span>{now || "Menu"}</span>
                <svg aria-hidden viewBox="0 0 12 12">
                  <path d="m2 4.25 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
              </>
            }
          >
            <ul className="menu">
              {[...SECTIONS, { id: "contact", label: "Contact", what: "A role or a project" }].map(({ id, label, what }) => (
                <li key={id}>
                  <a href={`${home}#${id}`} data-now={now === label || undefined}>
                    <b className="display">{label}</b>
                    <span>{what}</span>
                  </a>
                  {id === "work" ? (
                    <ul className="menu-products">
                      {stops.map((stop) => (
                        <li key={stop.slug}>
                          <a href={`${home}#${stop.slug}`} data-now={now === stop.name || undefined}>
                            {stop.name}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
            <div className="menu-foot">
              <a href={SITE.githubUrl} target="_blank" rel="noopener noreferrer">
                GitHub
                <NewTab />
              </a>
              <a href={SITE.linkedinUrl} target="_blank" rel="noopener noreferrer">
                LinkedIn
                <NewTab />
              </a>
              <a href="/brief">One-page brief</a>
              <MotionToggle labelled />
            </div>
          </Sheet>
          <a href={`${home}#contact`} data-plain className="button button-solid site-hire">
            Hire me
          </a>
        </nav>
      </div>
    </header>
  );
}
