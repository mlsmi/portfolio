"use client";

import { useEffect, useRef } from "react";

import { useSlidingHighlight } from "@/components/sliding-highlight";
import { SITE } from "@/lib/site-config";

const NAV = [
  { href: "#work", label: "Work" },
  // Phones scroll straight through it, and the bar has no room there.
  { href: "#activity", label: "Activity", wide: true },
  { href: "#stack", label: "Stack" },
];

/** Past this scroll offset (px) the bar contracts into its floating form. */
const FLOAT_AFTER = 120;

const LINK =
  "relative block px-2 py-1.5 text-sm text-ink/80 transition-colors hover:text-ink aria-[current=location]:text-ink sm:px-3";

/**
 * Resizable Navbar, adapted from Aceternity UI
 * (ui.aceternity.com/components/resizable-navbar) without `motion`: a
 * bare line of type at the top that contracts into a floating, inset bar once
 * the page scrolls (data-scrolled drives the CSS transition, .site-bar in
 * app/globals.css), with a highlight that glides between links.
 *
 * The highlight rests on the section being read: an IntersectionObserver
 * band across the upper middle of the viewport marks that section's link
 * aria-current="location". Elsewhere nothing is current and it hides. A
 * hairline along the bar's bottom edge fills with scroll progress (CSS
 * scroll timeline).
 */
export function SiteHeader() {
  const header = useRef<HTMLElement>(null);
  const { container, highlight, onPointerOver, onPointerLeave, rest } =
    useSlidingHighlight<HTMLElement>("a:not([data-plain])");

  useEffect(() => {
    const el = header.current;
    if (!el) return;
    let frame = 0;
    const sync = () => {
      frame = 0;
      el.dataset.scrolled = String(window.scrollY > FLOAT_AFTER);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  // Off the home page (the 404) the sections are elsewhere.
  useEffect(() => {
    header.current?.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
      if (!document.getElementById(a.hash.slice(1))) a.href = `/${a.hash}`;
    });
  }, []);

  useEffect(() => {
    const nav = container.current;
    if (!nav) return;
    const links = new Map<string, HTMLAnchorElement>();
    nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]:not([data-plain])').forEach((a) => links.set(a.hash.slice(1), a));
    const inBand = new Set<string>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inBand.add(entry.target.id);
          else inBand.delete(entry.target.id);
        }
        const current = [...inBand].pop() ?? null;
        links.forEach((a, id) => {
          if (id === current) a.setAttribute("aria-current", "location");
          else a.removeAttribute("aria-current");
        });
        const link = current ? links.get(current) : undefined;
        rest(link?.offsetParent ? link : null);
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    for (const id of links.keys()) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [container, rest]);

  return (
    <header ref={header} data-scrolled="false" className="fixed inset-x-0 top-0 z-40">
      <div className="site-bar">
        <a href="#top" className="display text-xl whitespace-nowrap text-ink transition-colors hover:text-accent">
          {SITE.name}
        </a>
        <nav
          ref={container}
          aria-label="Site"
          className="relative"
          onPointerOver={onPointerOver}
          onPointerLeave={onPointerLeave}
        >
          <span ref={highlight} aria-hidden className="slide-hl border border-accent/20 bg-accent-soft" />
          <ul className="flex items-center gap-0.5">
            {NAV.map((item) => (
              <li key={item.href} className={item.wide ? "hidden sm:block" : undefined}>
                <a href={item.href} className={LINK}>
                  {item.label}
                </a>
              </li>
            ))}
            <li className="hidden sm:block">
              <a href={SITE.githubUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
                GitHub
              </a>
            </li>
            <li className="ml-1.5 sm:ml-3">
              <a
                href="#contact"
                data-plain
                className="block bg-accent px-3 py-2 text-sm font-semibold whitespace-nowrap text-on-accent transition-colors hover:bg-ink sm:px-4"
              >
                Hire me
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
