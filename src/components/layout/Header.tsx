"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { useLocale } from "@/providers/LocaleProvider";

const desktop = "(min-width: 62rem)";
const sections = ["home", "menu", "kitchen"] as const;

// A single outline keeps the two wordmarks identical at every scale.
export function Wordmark() {
  return (
    <svg viewBox="0 0 390 84" width="390" height="84" aria-hidden="true" focusable="false"
      style={{ width: "100%", height: "auto", display: "block" }} fill="currentColor">
      <path d="M2 2h72l2 21h-2.5C70 9 65 5 53 5h-9v65q0 9 12 9v3H20v-3q12 0 12-9V5h-9C11 5 6 9 2.5 23H0Z" />
      <path d="M85 2h35v2.5q-12 0-12 9.5v57q0 8 9 8h6c15 0 22-5 27-21h2.5L149 82H85v-2.5q11 0 11-9.5V14q0-9.5-11-9.5Z" />
      <path d="M161 2h62l2 20h-2.5C219 9 213 5 201 5h-17v34h12q12 0 13-13h2.5v29H209q-1-13-13-13h-12v29q0 8 9 8h9c14 0 20-5 25-20h2.5l-3 23H161v-2.5q11 0 11-9.5V14q0-9.5-11-9.5Z" />
      <path d="M232 2h33v2.5q-12 0-8 10L278 66l19-49q5-12.5-9-12.5V2h27v2.5q-9 0-14 12.5l-26 66h-3L243 13q-3.5-8.5-11-8.5Z" />
      <path fillRule="evenodd" d="M351 0c22 0 39 17 39 42s-17 42-39 42-39-17-39-42S329 0 351 0Zm0 3c-17 0-25.5 15-25.5 39S334 81 351 81s25.5-15 25.5-39S368 3 351 3Z" />
      <path fill="var(--color-brass)" d="M351 57c-13-7-7-17-2-23q1 5 3 6c3-5 5-11 3-17 12 15 6 28-4 34Z" />
    </svg>
  );
}

const styles = `
  .tlevo-header {
    position: sticky;
    inset-block-start: 0;
    z-index: 30;
    padding-block-start: env(safe-area-inset-top);
    background: var(--color-espresso);
    border-bottom: 1px solid var(--color-line);
  }

  @supports (backdrop-filter: blur(1px)) {
    .tlevo-header {
      background: rgb(20 17 15 / 88%);
      backdrop-filter: blur(18px);
    }
  }

  .tlevo-bar {
    display: flex;
    gap: clamp(0.25rem, 1.5vw, 1.5rem);
    align-items: center;
    min-height: var(--header-height);
  }

  .tlevo-logo {
    display: flex;
    align-items: center;
    width: clamp(7rem, 13vw, 9.25rem);
    min-width: 0;
    min-height: 2.75rem;
    margin-inline-end: auto;
    color: var(--color-cream);
  }

  .tlevo-links {
    display: none;
    align-items: center;
    gap: clamp(1.75rem, 3vw, 3.5rem);
    margin-inline-end: auto;
    font-size: 0.9375rem;
    font-weight: 550;
  }

  .tlevo-links a, .tlevo-drawer a {
    display: flex;
    align-items: center;
    min-block-size: 2.75rem;
  }

  .tlevo-links a { position: relative; }
  .tlevo-links a::after {
    content: "";
    position: absolute;
    inset: auto 0 0.25rem;
    height: 1px;
    background: var(--color-brass);
    transform: scaleX(0);
    transform-origin: left;
  }
  .tlevo-links a:is(:hover, :focus-visible)::after { transform: scaleX(1); }

  .tlevo-bar .tlevo-reserve {
    flex: none;
    padding: 0;
    min-height: 2.75rem;
    width: 2.75rem;
  }
  .tlevo-reserve span { display: none; }

  .tlevo-toggle {
    display: grid;
    place-items: center;
    flex: none;
    width: 2.75rem;
    height: 2.75rem;
    color: var(--color-cream);
    border-radius: 50%;
  }
  .tlevo-toggle path { transform-origin: center; }
  .tlevo-toggle[aria-expanded="true"] path:first-child { transform: rotate(45deg) translateY(3px); }
  .tlevo-toggle[aria-expanded="true"] path:last-child { transform: rotate(-45deg) translateY(-3px); }

  .tlevo-drawer {
    position: absolute;
    inset: 100% 0 auto;
    overflow-y: auto;
    max-height: calc(100dvh - var(--header-height) - env(safe-area-inset-top));
    overscroll-behavior: contain;
    border-block: 1px solid var(--color-line);
    background: var(--color-espresso);
  }
  .tlevo-drawer nav {
    padding-block: 0.75rem calc(1.75rem + env(safe-area-inset-bottom));
  }
  .tlevo-drawer a:not(.button) {
    padding-block: 0.75rem;
    border-bottom: 1px solid var(--color-line);
    font: 500 clamp(1.875rem, 6vw, 2.625rem)/1.2 var(--font-display);
  }
  .tlevo-drawer .button { margin-block-start: 1.5rem; }
  .tlevo-drawer a:not(.button):hover, .tlevo-links a:hover, .tlevo-toggle:hover {
    color: var(--color-honey);
  }

  @media (min-width: 36rem) {
    .tlevo-bar .tlevo-reserve { width: auto; padding: 0.75rem 1.375rem; }
    .tlevo-reserve svg { display: none; }
    .tlevo-reserve span { display: inline; }
  }
  @media ${desktop} {
    .tlevo-links { display: flex; }
    .tlevo-toggle, .tlevo-drawer { display: none; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .tlevo-links a, .tlevo-toggle { transition: color 180ms; }
    .tlevo-links a::after, .tlevo-toggle path { transition: transform 280ms var(--ease-settle); }
    .tlevo-drawer:not([hidden]) { animation: tlevo-unfold 320ms var(--ease-settle); }
  }
  @keyframes tlevo-unfold {
    from { opacity: 0; transform: translateY(-0.5rem); }
    to { opacity: 1; transform: none; }
  }
`;

export function Header() {
  const { t } = useLocale();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const wide = window.matchMedia(desktop);
    const close = () => setOpen(false);
    function outside(event: Event) {
      if (event.target instanceof Node && !header.current?.contains(event.target)) close();
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      close();
      toggle.current?.focus({ preventScroll: true });
    }

    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("hashchange", close);
    wide.addEventListener("change", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("hashchange", close);
      wide.removeEventListener("change", close);
    };
  }, [open]);

  const closeMenu = () => setOpen(false);
  const links = sections.map((id) => (
    <a key={id} href={`#${id}`} onClick={closeMenu}>{t.nav[id]}</a>
  ));

  return (
    <header className="tlevo-header" ref={header}>
      <style href="tlevo-header" precedence="components">{styles}</style>
      <a href="#main-content" className="skip-link" onClick={closeMenu}>{t.nav.skip}</a>
      <div className="frame tlevo-bar">
        <a className="tlevo-logo" href="#home" aria-label={`${t.brand} · ${t.nav.home}`} onClick={closeMenu}>
          <Wordmark />
        </a>
        <nav className="tlevo-links" aria-label={t.nav.label}>{links}</nav>
        <LanguageSwitcher />
        <a className="button tlevo-reserve" href="#booking" aria-label={t.hero.book}
          title={t.hero.book} onClick={closeMenu}>
          <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="5" width="18" height="16" rx="3" />
            <path d="M7 3v4m10-4v4M3 10h18m-13 5 2.5 2.5 5-5" />
          </svg>
          <span>{t.hero.book}</span>
        </a>
        <button type="button" className="tlevo-toggle" aria-expanded={open}
          aria-label={open ? t.nav.close : t.nav.open} aria-controls={panelId}
          ref={toggle} onClick={() => setOpen((value) => !value)}>
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"
            stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M2 9h20" />
            <path d="M2 15h20" />
          </svg>
        </button>
      </div>
      <div id={panelId} className="tlevo-drawer" hidden={!open}>
        <nav className="frame" aria-label={t.nav.label}>
          {links}
          <a className="button" href="#booking" onClick={closeMenu}>{t.hero.book}</a>
        </nav>
      </div>
    </header>
  );
}
