"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { MotionToggle } from "@/components/motion-toggle";
import { useSlidingHighlight } from "@/components/sliding-highlight";
import { SITE } from "@/lib/site-config";

const NAV = [
  // Phones scroll straight through these, and the bar has no room there.
  { href: "#activity", label: "Activity", wide: true },
  { href: "#work", label: "Work" },
  { href: "#method", label: "Method", wide: true },
  { href: "#stack", label: "Stack", wide: true },
];

/** Past this scroll offset (px) the bar contracts into its floating form. */
const FLOAT_AFTER = 120;

/**
 * Resizable Navbar, adapted from Aceternity UI
 * (ui.aceternity.com/components/resizable-navbar) without `motion`: a
 * bare line of type at the top that contracts into a floating, inset bar
 * once the page scrolls (data-scrolled drives the CSS transition, .site-bar
 * in app/world.css), with a highlight that glides between links.
 *
 * The highlight rests on the section being read: whichever of the linked
 * sections started last above the middle of the window. A hairline along
 * the bar's bottom edge fills with scroll progress (CSS scroll timeline).
 */
export function SiteHeader() {
  // Off the front page (the brief, the 404) its sections are elsewhere.
  const home = usePathname() === "/" ? "" : "/";
  const header = useRef<HTMLElement>(null);
  const { container, highlight, onPointerOver, onPointerLeave, rest } =
    useSlidingHighlight<HTMLElement>("a:not([data-plain])");

  useEffect(() => {
    const el = header.current;
    const nav = container.current;
    if (!el || !nav) return;
    const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>('a[href*="#"]:not([data-plain])')).flatMap((a) => {
      const section = document.getElementById(a.hash.slice(1));
      return section ? [{ a, section }] : [];
    });
    const last = document.getElementById("contact");
    let frame = 0;
    let current: HTMLAnchorElement | null = null;
    const sync = () => {
      frame = 0;
      el.dataset.scrolled = String(window.scrollY > FLOAT_AFTER);
      const middle = window.innerHeight * 0.5;
      const over = last ? last.getBoundingClientRect().top < middle : false;
      const at = over ? undefined : links.filter(({ section }) => section.getBoundingClientRect().top < middle).pop();
      const next = at?.a ?? null;
      if (next === current) return;
      current?.removeAttribute("aria-current");
      next?.setAttribute("aria-current", "location");
      current = next;
      rest(next?.offsetParent ? next : null);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(sync);
    };
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [container, rest, home]);

  return (
    <header ref={header} data-scrolled="false" className="site-header">
      <div className="site-bar">
        <a href={`${home}#top`} className="display site-mark">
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
          <ul className="site-links">
            {NAV.map((item) => (
              <li key={item.href} data-wide={item.wide}>
                <a href={home + item.href}>{item.label}</a>
              </li>
            ))}
            <li data-wide>
              <a href={SITE.githubUrl} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            </li>
            <li>
              <MotionToggle />
            </li>
            <li>
              <a href={`${home}#contact`} data-plain className="button button-solid site-hire">
                Hire me
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
