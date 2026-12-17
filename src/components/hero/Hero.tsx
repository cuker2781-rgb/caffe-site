"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { DINING_TABLES, getHallSnapshot, SERVICE } from "@/data/hall";
import { formatCount } from "@/i18n/dictionaries";
import { useLocale } from "@/providers/LocaleProvider";
import type { HallSnapshot } from "@/types/bistro";

function LoadingDish() {
  const { t } = useLocale();
  return (
    <div role="status" className="tlevo-dish-loading">
      <div className="dish-stage">{t.viewer.loading}</div>
    </div>
  );
}

const PearScene = dynamic(() => import("@/components/three/PearScene"), {
  ssr: false,
  loading: LoadingDish,
});

const styles = `
  .tlevo-hero {
    position: relative;
    isolation: isolate;
    background: radial-gradient(ellipse 50% 78% at 76% 42%, #8f502425, transparent 82%);
    border-bottom: 1px solid var(--color-line);
  }
  .tlevo-hero:focus { outline: none; }
  .tlevo-opening {
    min-height: min(58rem, calc(100svh - var(--header-height) - 1px));
    padding-block: clamp(1.5rem, 3.5svh, 3.5rem);
    display: grid;
    grid-template-columns: minmax(0, .95fr) minmax(0, 1.05fr);
    grid-template-areas: "copy scene";
    align-items: center;
  }
  .tlevo-copy { grid-area: copy; min-width: 0; }
  .tlevo-heading { grid-area: title; }
  .tlevo-kicker {
    display: flex;
    gap: .95rem;
    align-items: center;
    color: var(--color-honey);
    font-size: clamp(.72rem, .83vw, .81rem);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: .15em;
  }
  .tlevo-kicker::before { content: ""; width: 2.6rem; height: 1px; background: var(--color-brass); }
  .tlevo-heading h1 {
    margin-block: clamp(1.125rem, 2vw, 2rem) 0;
    font: 500 clamp(3rem, 6.05vw, 5.65rem)/1.01 var(--font-display);
    letter-spacing: -.046em;
    text-wrap: balance;
  }
  .tlevo-heading h1 em {
    display: block;
    font-weight: 400;
    color: var(--color-honey);
    letter-spacing: -.025em;
  }
  .tlevo-hero .lead {
    grid-area: intro;
    max-width: 39ch;
    margin: clamp(1.25rem, 2.1vw, 2rem) 1.25rem clamp(1.5rem, 2.75vw, 2.6rem) 0;
  }
  .tlevo-hero-actions { grid-area: actions; align-self: start; }
  .tlevo-hero-actions .button { padding-inline: clamp(1rem, 1.6vw, 1.5rem); }
  .tlevo-hours {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: .25rem .9rem;
    font-size: .875rem;
    color: var(--color-oat);
    min-height: 1.5rem;
    margin-block-start: clamp(1.25rem, 2vw, 2rem);
  }
  .tlevo-hours span { display: inline-flex; align-items: center; gap: .6rem; }
  .tlevo-hours span::before {
    content: ""; width: .4375rem; height: .4375rem; border-radius: 50%; background: currentColor;
  }
  .tlevo-hours [data-status="open"] { color: var(--color-sage); }
  .tlevo-hours [data-status="open"]::before { box-shadow: 0 0 .7rem #afdc9c5e; }
  .tlevo-hours .measure { font-size: .8425rem; }
  .tlevo-hours .measure:not(:first-child) { border-inline-start: 1px solid var(--color-line); padding-left: .9rem; }
  .tlevo-scene { grid-area: scene; min-width: 0; }
  .tlevo-dish-loading .dish-stage {
    display: grid; place-items: center; aspect-ratio: 1.22; font-size: .875rem; color: var(--color-oat);
  }
  .tlevo-dish-loading { padding-bottom: 5.125rem; }
  @media (prefers-reduced-motion: no-preference) {
    .tlevo-heading, .tlevo-hero .lead, .tlevo-hero-actions {
      animation: tlevo-enter .65s var(--ease-settle) backwards;
    }
    .tlevo-hero .lead { animation-delay: .06s; }
    .tlevo-hero-actions { animation-delay: .11s; }
  }
  @media (min-width: 62rem) and (max-width: 70rem) {
    .tlevo-hero-actions .actions { gap: .5rem; }
    .tlevo-hero-actions .button { padding-inline: .85rem; font-size: .875rem; }
  }
  @media (max-width: 61.999rem) {
    .tlevo-opening {
      max-width: 42rem;
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: auto;
      grid-template-areas: "title" "intro" "scene" "actions";
      min-height: 0;
      padding-block: clamp(2rem, 6vw, 3rem) 2.5rem;
    }
    .tlevo-copy { display: contents; }
    .tlevo-hero { background: radial-gradient(ellipse 70% 45% at 50% 51%, #98532421, transparent); }
    .tlevo-heading h1 { font-size: clamp(2.5rem, 11.4vw, 4.8rem); }
    .tlevo-kicker { gap: .75rem; }
    .tlevo-kicker::before { width: 1.75rem; }
    .tlevo-hero .lead { max-width: 46ch; margin: 1rem 0 .375rem; line-height: 1.5; }
    .tlevo-hero-actions { margin-top: 1.5rem; }
    .tlevo-hero-actions .button { flex: 1 1 auto; }
    .tlevo-hours { justify-content: center; margin-top: 1rem; }
  }
  @media (max-width: 34rem) {
    .tlevo-hero-actions .actions { gap: .65rem; }
    .tlevo-hero-actions { margin-top: 1.125rem; }
    .tlevo-hero-actions .button { flex-basis: 100%; }
    .tlevo-hours { font-size: .8125rem; }
  }
`;

// Only an aggregate snapshot crosses the component boundary. Visitor data stays out of the hero.
function HallStatus({ hall }: { hall: HallSnapshot | null }) {
  const { locale, t } = useLocale();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    function update() { setNow(Date.now()); }
    update();
    const timer = window.setInterval(update, 15_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  const status = now === null ? null : getHallSnapshot([], new Date(now)).status;
  const age = hall && now !== null ? now - Date.parse(hall.updatedAt) : Infinity;
  const count = hall && hall.status === "open" && status === "open" && age >= -15_000 && age < 60_000 &&
    Number.isInteger(hall.availableTables) && hall.availableTables >= 0 && hall.availableTables <= DINING_TABLES.length
    ? hall.availableTables
    : null;

  return (
    <div className="tlevo-hours" role="status" aria-label={t.hall.label} aria-atomic="true">
      {status && <span data-status={status}>{t.hall.status[status]}</span>}
      <div className="measure">
        {count === null ? (
          <><time dateTime={SERVICE.opens}>{SERVICE.opens}</time>–<time dateTime={SERVICE.closes}>{SERVICE.closes}</time></>
        ) : count === 0 ? t.hall.full : formatCount(locale, "availableTables", count)}
      </div>
    </div>
  );
}

export function Hero({ hall = null }: { hall?: HallSnapshot | null }) {
  const { locale, t } = useLocale();
  const words = t.hero.title.split(" ");
  const accent = words.splice(locale === "uk" ? -1 : -2).join(" ");

  return (
    <section id="home" className="tlevo-hero" tabIndex={-1} aria-labelledby="tlevo-title">
      <style href="tlevo-hero" precedence="components">{styles}</style>
      <div className="frame tlevo-opening">
        <div className="tlevo-copy">
          <div className="tlevo-heading">
            <p className="tlevo-kicker">{t.hero.eyebrow}</p>
            <h1 id="tlevo-title">{words.join(" ")} <em>{accent}</em></h1>
          </div>
          <p className="lead">{t.hero.intro}</p>
          <div className="tlevo-hero-actions">
            <div className="actions">
              <a className="button" href="#booking">
                {t.hero.book}
                <svg width="19" height="19" viewBox="0 0 20 20" stroke="currentColor"
                  strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2.5 10h15m-6-6 6 6-6 6" />
                </svg>
              </a>
              <a className="button button--quiet" href="#menu">
                <svg width="19" height="19" viewBox="0 0 20 20" stroke="currentColor"
                  strokeWidth="1.25" fill="none" strokeLinejoin="round" aria-hidden="true">
                  <path d="m10 1 8 4.5v9L10 19l-8-4.5v-9ZM2 5.5l8 4.6 8-4.6M10 10v9" />
                </svg>
                {t.hero.explore}
              </a>
            </div>
            <HallStatus hall={hall} />
          </div>
        </div>
        <div className="tlevo-scene"><PearScene /></div>
      </div>
    </section>
  );
}
