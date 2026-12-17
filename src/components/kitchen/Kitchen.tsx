"use client";

import { memo, useId, useState, type ReactNode } from "react";
import { BookingForm } from "@/components/booking/BookingForm";
import { Hero } from "@/components/hero/Hero";
import { useLocale } from "@/providers/LocaleProvider";
import type { HallSnapshot } from "@/types/bistro";

// The booking calendar already polls the hall. Keep the menu subtree stable between updates.
export function DiningRoom({ children }: { readonly children: ReactNode }) {
  const [hall, setHall] = useState<HallSnapshot | null>(null);

  return (
    <>
      <Hero hall={hall} />
      <div className="tlevo-menu-band">{children}</div>
      <BookingForm onHallAction={setHall} />
    </>
  );
}

const outline = "M1-148C-54-157-44-92-81-40C-110 1-126 28-112 79C-100 123-62 156-13 146Q-3 143 11 147C72 155 117 108 118 49C118-3 82-29 64-70C48-108 52-156 1-148Z";

// The curvature of each engraved line changes as the fruit widens towards its base.
function hatching() {
  const cuts: string[] = [];
  for (let i = 0; i < 95; i++) {
    const y = i * 4 - 190;
    const bend = Math.round(34 * Math.tanh((y + 21) / 62));
    cuts.push(`M-132 ${y - 8}q119 ${bend * 2 + 17} 264 3`);
  }
  return cuts.join("");
}

const cuts = hatching();

const meridians = Array.from({ length: 51 }, (_, i) => {
  const x = i - 25;
  return `M${x * 1.8} -165C${x * 1.1 - 4} -59 ${x * 6.6 - 6} -20 ${x * 5.7} 57Q${x * 5.3} 130 ${x * 1.6} 157`;
}).join("");

const veins = Array.from({ length: 23 }, (_, i) => {
  const x = 4 + 6 * i;
  const h = Math.round(Math.sin(Math.PI * (x + 18) / 172) * 38);
  return `M${x} 0q17 -3 32 -${h}M${x + 2} 0q17 4 31 ${h}`;
}).join("");

const seed = "M0-13C-4-6-9 2-6 9C-3 15 6 14 7 7Q8 0 0-13Z";

const PearEtching = memo(function PearEtching() {
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const key = (name: string) => `${prefix}-${name}`;
  const ink = (name: string) => `url(#${key(name)})`;

  return (
    <svg className="tlevo-etching" viewBox="0 0 600 492" aria-hidden="true" focusable="false"
      fill="none" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <radialGradient id={key("skin")} cx=".26" cy=".35" r=".76">
          <stop stopColor="#a06d3a" />
          <stop offset=".37" stopColor="#604026" />
          <stop offset=".82" stopColor="#2f2016" />
          <stop offset="1" stopColor="#181310" />
        </radialGradient>
        <radialGradient id={key("gold")} cx=".25" cy=".38" r=".79">
          <stop stopColor="#ffe0a1" />
          <stop offset=".48" stopColor="#dc9e56" />
          <stop offset=".81" stopColor="#a26739" />
          <stop offset="1" stopColor="#593623" />
        </radialGradient>
        <radialGradient id={key("flesh")} cx=".48" cy=".61" r=".56">
          <stop stopColor="#59351f" />
          <stop offset=".45" stopColor="#ae7943" />
          <stop offset=".86" stopColor="#d4a66a" />
          <stop offset="1" stopColor="#8d542b" />
        </radialGradient>
        <radialGradient id={key("shade")}>
          <stop stopColor="#090604" stopOpacity=".94" />
          <stop offset="1" stopColor="#100b08" stopOpacity="0" />
        </radialGradient>
        <pattern id={key("freckles")} width="63" height="57" patternUnits="userSpaceOnUse"
          patternTransform="rotate(17)">
          <path d="M4 12h.3m12-7h.6m19 14h.2m18 5h.4M8 42h.4m11-8h.2m6 12h.5m5 4h.3m15-8h.2M55 4h.5"
            stroke="#29180f" strokeWidth="2.5" />
          <path d="M6 13h.1m12-7h.3m18 14h.6m18 5h.3M9 44h.3m19 3h.4m19-2h.3M56 6h.4M28 9h.1M4 25h.1M38 31h.3"
            stroke="#edc48b" strokeWidth="1.35" />
        </pattern>
        <clipPath id={key("pear")}><path d={outline} /></clipPath>
        <path id={key("leaf-shape")} d="M0 0Q31-52 96-36Q124-29 164 1Q132 1 100 18Q45 47 0 0Z" />
        <clipPath id={key("leaf-clip")}><use href={`#${key("leaf-shape")}`} /></clipPath>
        <g id={key("leaf")} stroke="#bf8c55">
          <use href={`#${key("leaf-shape")}`} fill="#36271b" strokeWidth="1.6" />
          <g clipPath={ink("leaf-clip")}>
            <path d="M-3 0Q70-7 164 1V-54H0Z" fill="#553820" stroke="none" />
            <path d={veins} strokeWidth="1.1" />
            <path d={veins} transform="translate(3 -1)" strokeWidth=".6" opacity=".7" />
            <path d="M-5 0Q80-6 164 1" stroke="#e9c48a" strokeWidth="2.2" />
          </g>
        </g>
        <g id={key("pip")}>
          <path d={seed} fill="#271710" stroke="#edbe79" strokeWidth="1.7" />
          <path d="M-3-3Q-7 6-2 9" stroke="#c59558" strokeWidth="1.6" />
        </g>
      </defs>

      <ellipse cx="307" cy="423" rx="257" ry="40" fill={ink("shade")} />
      <g stroke="#c39156">
        {Array.from({ length: 15 }, (_, i) => {
          const width = Math.round(224 * Math.sin(.22 + i * .19));
          return <path key={i} d={`M${301 - width} ${401 + i * 3}h${width * 2}`}
            strokeDasharray="16 5 57 4 25 6 40 2 80 9" opacity={.42 - i * .022} />;
        })}
      </g>

      <g>
        <path d="M385 139Q403 60 446 49L456 54Q415 67 393 142Z"
          fill="#895b37" stroke="#d4a36b" strokeWidth="1.6" />
        <path d="M389 132Q407 70 446 53M414 81Q382 76 351 84M424 71Q448 65 463 81"
          stroke="#e3b77c" strokeWidth="1.7" />
        <use href={`#${key("leaf")}`} transform="translate(376 80) rotate(184) scale(1.2 -1.12)" />
        <use href={`#${key("leaf")}`} transform="translate(444 72) rotate(39) scale(.86 .98)" />
      </g>
      <g transform="translate(357 273) rotate(12)">
        <path d={outline} fill={ink("skin")} stroke="#e8bb7b" strokeWidth="1.9" />
        <g clipPath={ink("pear")}>
          <path d={cuts} stroke={ink("gold")} strokeWidth="1.75" />
          <path d={meridians} stroke={ink("gold")} strokeWidth="1.25" />
          <path d={outline} fill={ink("freckles")} opacity=".84" />
          <path d={outline} transform="scale(.974)" stroke={ink("gold")} strokeWidth="1.6" />
          <path d="M-15-145q13 15 33-1M-23-142q18 22 45 3M-4 141q11-10 28-3"
            stroke="#28190f" strokeWidth="2.4" />
        </g>
      </g>

      <g transform="translate(207 302) rotate(-34) scale(.89)">
        <path d="M-4-143Q-23-186-2-211L5-207Q-10-185 4-146Z"
          fill="#774c29" stroke="#d8a368" strokeWidth="2" />
        <path d="M-9-166Q-23-179-40-175" stroke="#d8a368" strokeWidth="1.8" />
        <use href={`#${key("leaf")}`} transform="translate(-29 -175) rotate(151) scale(.65 .74)" />
        <path d={outline} fill={ink("skin")} stroke="#bd8348" strokeWidth="2" />
        <g clipPath={ink("pear")}><path d={cuts} stroke="#dda75b" strokeWidth="1.4" /></g>
        <g transform="translate(13 -2) scale(.9 .98)">
          <path d={outline} fill={ink("flesh")} stroke="#f4c989" strokeWidth="2.4" />
          <g clipPath={ink("pear")}>
            {Array.from({ length: 23 }, (_, i) => (
              <path key={i} d={outline}
                transform={`translate(0 ${i * 1.95}) scale(${.965 - i * .031})`}
                stroke="#3c2414" strokeWidth="1.3" opacity=".58" vectorEffect="non-scaling-stroke" />
            ))}
            <path d={meridians} stroke="#fbe0a1" strokeWidth="1.2" opacity=".45" />
            <path d={outline} fill={ink("freckles")} opacity=".25" />
            <path d="M-5-149C6-84-1-43-16-9C-44 46-41 76-4 99C29 81 47 45 16-9C4-33 8-106 3-148"
              fill="#d6a564" stroke="#704324" strokeWidth="2" />
            <path d="M0-147Q6-52-2 17T-1 142M-5 14C-40 42-29 78-4 88M5 11C36 41 30 69 2 86"
              stroke="#704324" strokeWidth="2.4" />
            <use href={`#${key("pip")}`} transform="translate(-14 48) rotate(12) scale(1.15 1.4)" />
            <use href={`#${key("pip")}`} transform="translate(12 42) rotate(-12) scale(1.1 1.32)" />
            <path d="M-18 146q11-14 16-13l16 11" fill="#26180e" stroke="#53321c" strokeWidth="3" />
          </g>
        </g>
      </g>
    </svg>
  );
});

export function Kitchen() {
  const { t } = useLocale();
  const { title, text, metrics } = t.kitchen;
  const heading = useId();

  return (
    <section className="tlevo-kitchen" id="kitchen" tabIndex={-1} aria-labelledby={heading}>
      <style href="tlevo-kitchen" precedence="components">{styles}</style>
      <div className="frame tlevo-kitchen-layout">
        <div className="tlevo-kitchen-story reveal">
          <div className="tlevo-kitchen-label">{t.nav.kitchen}</div>
          <h2 id={heading}>{title}</h2>
          <p className="lead">{text}</p>
        </div>
        <div className="tlevo-print">
          <PearEtching />
        </div>
        <div className="tlevo-kitchen-facts reveal">
          <dl>
            {(["cream", "pear", "coffee"] as const).map((key) => (
              <div key={key}>
                <dt>{metrics[key].label}</dt>
                <dd>{metrics[key].value}</dd>
              </div>
            ))}
          </dl>
          <a href="#booking">
            {t.hero.book}
            <svg aria-hidden="true" viewBox="0 0 36 20" width="36" height="20" fill="none"
              stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 10h31m-8-8 8 8-8 8" />
            </svg>
          </a>
        </div>
      </div>
    </section>
  );
}

const styles = `
  #main-content:focus, .tlevo-kitchen:focus { outline: none; }
  .tlevo-menu-band {
    border-block-end: 1px solid var(--color-line);
    background: linear-gradient(180deg, #291f192b, transparent 78%);
  }
  .tlevo-kitchen {
    isolation: isolate; overflow: clip;
    padding-block: clamp(3rem, 6.8vw, 7.5rem);
    border-top: 1px solid var(--color-line);
    background: radial-gradient(ellipse 46% 92% at 23% 48%, #55321b5e, transparent),
      linear-gradient(110deg,#1f1813, #181310 65%, #171310);
  }
  .tlevo-kitchen-layout {
    display: grid; align-items: center;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.08fr);
    grid-template-areas: "print story" "print facts";
    column-gap: clamp(2rem,6vw,6rem); row-gap: clamp(1.75rem, 3vw, 3.25rem);
  }
  .tlevo-kitchen-story { grid-area: story; align-self: end; }
  .tlevo-kitchen-label {
    display: flex; align-items: center; gap: .875rem;
    text-transform: uppercase; color: var(--color-honey); font-size: .8125rem;
    font-weight: 600; letter-spacing: .15em;
  }
  .tlevo-kitchen-label::before { content: ""; background: currentColor; width: 2.5rem; height: 1px; }
  .tlevo-kitchen h2 {
    margin: 1rem 0 1.25rem;
    font: 500 clamp(2.625rem,5.4vw,5rem)/1.01 var(--font-display); letter-spacing: -.04em;
    text-wrap: balance;
  }
  .tlevo-kitchen .lead { line-height: 1.67; max-width: 46ch; }
  .tlevo-print { grid-area: print; width: 100%; position: relative; pointer-events: none; }
  .tlevo-print::before {
    content: ""; position: absolute; inset: -6%; z-index: -1;
    background: radial-gradient(ellipse 47% 48%, #b4642321, transparent);
  }
  .tlevo-etching { width: 100%; height: auto; display: block; }
  .tlevo-kitchen-facts { grid-area: facts; align-self: start; }
  .tlevo-kitchen dl {
    display: grid; grid-template-columns: repeat(3,minmax(0,1fr));
    padding-block: 1.375rem; border-block: 1px solid var(--color-line);
  }
  .tlevo-kitchen dl > div { display: grid; align-content: start; gap: .5rem; }
  .tlevo-kitchen dl > :where(div + div) {
    padding-inline-start: clamp(.875rem, 2.15vw, 2rem); border-inline-start: 1px solid var(--color-line);
  }
  .tlevo-kitchen dl > :where(div:not(:last-child)) { padding-inline-end: clamp(.875rem, 1.7vw, 1.75rem); }
  .tlevo-kitchen dt {
    color: var(--color-oat); font-size: clamp(.8125rem,1.04vw,.9375rem); line-height: 1.5;
    text-wrap: balance;
  }
  .tlevo-kitchen dd {
    grid-area: 1 / 1;
    color: var(--color-honey); font: 500 clamp(2rem,3.05vw,3.125rem)/1.08 var(--font-display);
    letter-spacing: -.03em; white-space: nowrap; font-variant-numeric: lining-nums;
  }
  .tlevo-kitchen-facts > a {
    display: inline-flex; align-items: center; gap: 1.125rem; min-height: 2.875rem;
    color: var(--color-honey); font-weight: 600; font-size: .9375rem; margin-top: 1.375rem;
  }
  .tlevo-kitchen-facts > a:is(:hover, :focus-visible) { color: var(--color-cream); }
  @media (max-width: 57rem) {
    .tlevo-kitchen {
      background: radial-gradient(ellipse 85% 38% at 45% 48%, #55321b75, transparent), #1b1511;
    }
    .tlevo-kitchen-layout {
      max-width: 42rem; grid-template-columns: minmax(0,1fr);
      grid-template-areas: "story" "print" "facts"; row-gap: 1.125rem;
    }
    .tlevo-print { max-width: 27rem; margin-inline: auto; }
    .tlevo-kitchen h2 { font-size: clamp(2.375rem, 8.7vw, 4rem); }
    .tlevo-kitchen dd { font-size: clamp(1.875rem,6vw,2.5rem); }
  }
  @media (max-width: 29rem) {
    .tlevo-kitchen dl { display: block; padding: 0; border: none; }
    .tlevo-kitchen dl > div {
      grid-template-columns: 6rem minmax(0,1fr); align-items: center;
      gap: .875rem; border: 0; border-top: 1px solid var(--color-line); padding: .875rem 0;
    }
    .tlevo-kitchen dt { font-size: .875rem; }
    .tlevo-kitchen-facts > a { margin-top: .75rem; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .tlevo-kitchen-facts a svg { transition: transform .36s var(--ease-settle); }
    .tlevo-kitchen-facts a:is(:hover,:focus-visible) svg { transform: translateX(.375rem); }
    @supports (animation-timeline: view()) and (animation-range: entry 0% cover 30%) {
      .tlevo-etching {
        animation: tlevo-etching-unveil 1s ease-out both;
        animation-timeline: view(); animation-range: entry 0% cover 35%;
      }
      .tlevo-menu-band .tlevo-menu-head, .tlevo-booking form > h2 {
        animation: tlevo-enter 1s ease-out both;
        animation-timeline: view(); animation-range: entry 0% cover 18%;
      }
    }
  }
  @keyframes tlevo-etching-unveil {
    from { opacity: .32; transform: translateY(1.5rem) scale(.96); }
    to { opacity: 1; transform: none; }
  }
`;
