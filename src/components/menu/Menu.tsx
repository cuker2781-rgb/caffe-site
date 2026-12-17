"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { DishCard, PortionControl } from "@/components/menu/DishCard";
import { CATEGORIES, getDishes, quotePreorder, type PreorderQuote } from "@/data/menu";
import { formatCount, formatPrice } from "@/i18n/dictionaries";
import { useLocale } from "@/providers/LocaleProvider";
import { HOTSPOTS, type CategoryId, type DishId, type PreorderItem } from "@/types/bistro";

const storageKey = "tlevo.preorder.v1";
const empty: PreorderQuote = { preorder: [], totalKopiyky: 0, preparationMinutes: 0 };
const listeners = new Set<() => void>();
let saved: PreorderQuote | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// React uses the empty server snapshot until hydration. Only the browser reads the tab's draft.
function snapshot() {
  if (saved) return saved;
  try {
    saved = quotePreorder(JSON.parse(sessionStorage.getItem(storageKey) ?? "[]")) ?? empty;
  } catch {
    saved = empty;
  }
  return saved;
}

function commit(items: readonly PreorderItem[]) {
  const next = quotePreorder(items);
  if (!next) return false;
  saved = next;
  try {
    if (items.length) sessionStorage.setItem(storageKey, JSON.stringify(items));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // The in-memory order remains usable in browsers with storage disabled.
  }
  listeners.forEach((listener) => listener());
  return true;
}

function setQuantity(dishId: DishId, quantity: number) {
  if (!Number.isSafeInteger(quantity) || quantity < 0) return false;
  const items = snapshot().preorder.map(({ dishId, quantity }) => ({ dishId, quantity }));
  const index = items.findIndex((item) => item.dishId === dishId);
  if (index >= 0) {
    if (quantity === 0) items.splice(index, 1);
    else items[index] = { dishId, quantity };
  } else if (quantity > 0) items.push({ dishId, quantity });
  return commit(items);
}

// Booking and menu share this draft, with prices recalculated from the current catalogue.
export function usePreorder() {
  const quote = useSyncExternalStore(subscribe, snapshot, () => empty);
  const items: PreorderItem[] = quote.preorder.map(({ dishId, quantity }) => ({ dishId, quantity }));
  return {
    items,
    quote,
    portions: items.reduce((count, item) => count + item.quantity, 0),
    setQuantity,
    clear: () => commit([]),
  };
}

function SceneLoading() {
  const { t } = useLocale();
  return <div className="dish-stage tlevo-menu-loading" role="status">{t.viewer.loading}</div>;
}

const PearScene = dynamic(() => import("@/components/three/PearScene"), {
  ssr: false, loading: SceneLoading,
});

type IllustrationId = Exclude<DishId, "pear">;
type Pin = readonly [number, number];
const pins = {
  cortado: { espresso: [39, 51], foam: [58, 24], honey: [58, 70] },
  oysterMushrooms: { edges: [44, 34], polenta: [61, 66], jus: [31, 66] },
} satisfies { [D in IllustrationId]: Record<(typeof HOTSPOTS)[D][number], Pin> };

// The fallback illustrations use the same anchor names as the interactive scenes.
function Cortado({ prefix: p }: { prefix: string }) {
  const paint = (id: string) => `url(#${p}-${id})`;
  return (
    <>
      <defs>
        <linearGradient id={p + "-brew"} x2="0" y2="1">
          <stop stopColor="#f1c38a" /><stop offset=".22" stopColor="#c98248" />
          <stop offset=".64" stopColor="#853b14" /><stop offset=".91" stopColor="#391609" />
          <stop offset=".96" stopColor="#b95b0e" /><stop offset="1" stopColor="#ed9a32" />
        </linearGradient>
        <linearGradient id={p + "-glass"}>
          <stop stopColor="#fcf0cb" stopOpacity=".8" /><stop offset=".025" stopColor="#24150e" stopOpacity=".78" />
          <stop offset=".1" stopColor="#ffdfad" stopOpacity=".47" /><stop offset=".21" stopColor="#ffe9bb" stopOpacity=".07" />
          <stop offset=".56" stopColor="#2f1308" stopOpacity=".04" /><stop offset=".82" stopColor="#1a0c03" stopOpacity=".66" />
          <stop offset=".92" stopColor="#d38745" stopOpacity=".3" /><stop offset=".97" stopColor="#241509" stopOpacity=".65" />
          <stop offset="1" stopColor="#ffeac7" stopOpacity=".9" />
        </linearGradient>
        <radialGradient id={p + "-crema"} cx=".38" cy=".44" r=".62">
          <stop stopColor="#fce1bb" /><stop offset=".65" stopColor="#daa35e" />
          <stop offset=".9" stopColor="#b76827" /><stop offset="1" stopColor="#71340e" />
        </radialGradient>
        <linearGradient id={p + "-saucer"} x2=".7" y2=".95">
          <stop stopColor="#906947" /><stop offset=".32" stopColor="#3e2b1f" />
          <stop offset=".72" stopColor="#211815" /><stop offset="1" stopColor="#5a4233" />
        </linearGradient>
        <clipPath id={p + "-cut"}><path d="M137 125 174 360Q300 457 426 360L463 125Z" /></clipPath>
      </defs>
      <ellipse cx="308" cy="391" rx="244" ry="72" fill="#090502" opacity=".85" filter={paint("shadow")} />
      <ellipse cx="300" cy="362" rx="255" ry="106" fill="#1a100b" stroke="#45352b" strokeWidth="3" />
      <ellipse cx="300" cy="353" rx="256" ry="105" fill={paint("saucer")} stroke="#99704b" strokeWidth="2" />
      {[248, 243, 177, 171, 168].map((r) => (
        <ellipse key={r} cx="300" cy="353" rx={r} ry={r * .407} stroke="#edca9850" fill="none" />
      ))}
      <ellipse cx="309" cy="360" rx="164" ry="57" fill="#0e0604" filter={paint("shadow")} />
      <path d="M137 125 174 360C180 420 420 420 426 360L463 125Z" fill="#392117" stroke="#dab58a" strokeWidth="2" />
      <path d="M144 132 181 337C186 391 414 391 419 337L456 132Z" fill={paint("brew")} />
      <g clipPath={paint("cut")}>
        <path d="M141 135C148 224 451 226 460 135L460 163C444 243 160 247 141 163Z" fill="#ffe5ba" opacity=".82" />
        <path d="M170 338C210 407 395 377 435 340L435 363C376 421 217 409 170 359Z" fill="#dda361" opacity=".47" />
        <path d="M135 113H466V420H135Z" fill={paint("glass")} />
        {Array.from({ length: 22 }, (_, i) => {
          const a = (i + .5) * Math.PI / 22, x = Math.cos(a), y = Math.sin(a);
          const line = `M${300 + x * 166} ${150 + 69 * y}L${300 + x * 125} ${353 + 46 * y}`;
          return <g key={i}><path d={line} stroke="#0e0603" strokeWidth={2 + 3 * y} opacity=".28" />
            <path d={line} stroke="#fff0cc" transform="translate(3 -1)" strokeWidth={1 + y * 2} opacity=".25" /></g>;
        })}
        <path d="m164 157 25 27 30 185-16-6Z" fill="#fff8ec" opacity=".28" />
        <path d="m430 183-16 4-23 174 9-4Z" fill="#fff5d6" opacity=".16" />
      </g>
      <ellipse cx="300" cy="126" rx="163" ry="71" fill="#55311c" stroke="#ffdcb4" strokeWidth="3" />
      <ellipse cx="300" cy="129" rx="157" ry="65" fill="#f7dbb0" />
      <ellipse cx="300" cy="130" rx="152" ry="60" fill={paint("crema")} />
      <g transform="translate(300 131) scale(1 .46) rotate(-24)">
        {Array.from({ length: 7 }, (_, i) => {
          const w = 109 - i * 11, y = 78 - i * 19;
          return <path key={i} d={`M0 ${y} Q${-w} ${y + 6} ${-w} ${y - 66} Q${-w * .78} ${y - 23} 0 ${y - 11} Q${w * .78} ${y - 23} ${w} ${y - 66} Q${w} ${y + 6} 0 ${y}`} fill="#fff3d8" />;
        })}
        <path d="M0-44C-73-83-22-117 0-86 22-117 73-83 0-44M0-75Q11 5 0 111Q-10 3 0-75" fill="#fff6dc" />
      </g>
      <path d="M138 124C136 206 456 232 463 124M174 357Q181 387 248 397" fill="none" stroke="#fff5d8" strokeWidth="3" opacity=".75" />
    </>
  );
}

function Mushrooms({ prefix: p }: { prefix: string }) {
  const paint = (id: string) => `url(#${p}-${id})`;
  return (
    <>
      <defs>
        <radialGradient id={p + "-plate"} cx=".41" cy=".35" r=".68">
          <stop stopColor="#8b7d68" /><stop offset=".67" stopColor="#403a31" />
          <stop offset=".84" stopColor="#665948" /><stop offset="1" stopColor="#292118" />
        </radialGradient>
        <radialGradient id={p + "-polenta"} cx=".64" cy=".62">
          <stop stopColor="#ad5e16" /><stop offset=".57" stopColor="#edac37" />
          <stop offset=".87" stopColor="#fbd374" /><stop offset="1" stopColor="#bd771e" />
        </radialGradient>
        <linearGradient id={p + "-cap"} x2=".12" y2="1">
          <stop stopColor="#291306" /><stop offset=".12" stopColor="#ad5a1c" />
          <stop offset=".37" stopColor="#6e3411" /><stop offset=".8" stopColor="#ca8540" />
          <stop offset="1" stopColor="#f9d99b" />
        </linearGradient>
        <g id={p + "-fan"}>
          <path d="M-13 8Q-23-44-103-88C-131-102-104-118-83-127S-61-143-36-139Q-27-138-10-151C14-166 26-141 47-145S85-135 92-120Q131-88 92-76C26-58 18-27 13 4Q7 19-13 8Z"
            fill={paint("cap")} stroke="#3c1907" strokeWidth="5" />
          {Array.from({ length: 31 }, (_, i) => {
            const f = i / 15 - 1, y = -142 + f * f * 49 + Math.sin(i * 9) * 5;
            const d = `M${f * 12} ${-4 - (i % 5) * 7} Q${f * 27} -81 ${f * 105} ${y}`;
            return <g key={i}><path d={d} fill="none" stroke="#3f1604" opacity=".73" strokeWidth="3" />
              <path d={d} transform="translate(-2 1)" fill="none" stroke="#f3bd74" opacity=".68" strokeWidth="1.4" /></g>;
          })}
          <path d="M-108-99Q-102-113-83-120T-41-133Q-29-131-10-144C23-157 19-133 56-139Q80-130 94-108"
            stroke="#eba451" strokeWidth="3" fill="none" opacity=".85" />
        </g>
        <g id={p + "-thyme"}>
          <path d="M0 0Q27-39 76-45" fill="none" stroke="#8f8c37" strokeWidth="2" />
          {[0, 1, 2, 3, 4].map((n) => (
            <g key={n} transform={`translate(${14 + n * 14} ${-16 - n * 11 + n * n}) rotate(${n * 8})`}>
              <ellipse cy="-8" rx="4" ry="10" fill="#7f8c39" />
              <ellipse cx="8" rx="10" ry="4" fill="#b1ae53" />
            </g>
          ))}
        </g>
      </defs>
      <ellipse cx="310" cy="279" rx="263" ry="169" fill="#050302" filter={paint("shadow")} />
      <ellipse cx="300" cy="250" rx="276" ry="184" fill="#211b15" />
      <ellipse cx="300" cy="233" rx="276" ry="181" fill={paint("plate")} stroke="#ab8b63" strokeWidth="3" />
      {[272, 266, 261, 235, 212].map((r) => (
        <ellipse key={r} cx="300" cy="233" rx={r} ry={r * .65} stroke="#d8c9a53d" fill="none" />
      ))}
      <path d="M121 248C144 118 391 116 460 206C530 294 393 353 282 366Q107 354 121 248Z" fill="#391404" stroke="#b06422" strokeWidth="2" />
      <path d="M141 259C104 214 222 136 309 148C422 116 486 215 459 274C437 330 347 358 252 337Q157 315 141 259Z" fill={paint("polenta")} />
      <path d="M226 320Q394 366 451 265Q392 347 226 320" fill="#f6db84" />
      <ellipse cx="291" cy="235" rx="129" ry="73" fill="#371706" filter={paint("shadow")} />
      {["292 262 -54 .89", "311 235 53 .96", "286 244 5 1.04", "295 277 -67 .82", "315 272 61 .71", "306 274 -14 .81"].map((pose) => {
        const [x, y, angle, scale] = pose.split(" ");
        return <use key={pose} href={`#${p}-fan`} transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale} ${Number(scale) * .85})`} />;
      })}
      <use href={`#${p}-thyme`} transform="translate(269 235) rotate(-8)" />
      <use href={`#${p}-thyme`} transform="translate(287 264) rotate(46) scale(.85)" />
      {Array.from({ length: 64 }, (_, i) => {
        const r = 134 + 53 * Math.sin(i * 4.8), a = i * 2.4;
        return <circle key={i} cx={300 + Math.cos(a) * r} cy={240 + Math.sin(a) * r * .66}
          r={.65 + i % 3} fill={["#231006", "#8d6820", "#e2b763"][i % 3]} opacity=".75" />;
      })}
    </>
  );
}

export function DishIllustration({ id }: { id: IllustrationId }) {
  const { t } = useLocale();
  const prefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [active, select] = useState<number | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const copy = t.dishes[id];
  const spots = id === "cortado"
    ? HOTSPOTS.cortado.map((key) => ({ point: pins.cortado[key], ...t.dishes.cortado.hotspots[key] }))
    : HOTSPOTS.oysterMushrooms.map((key) => ({ point: pins.oysterMushrooms[key], ...t.dishes.oysterMushrooms.hotspots[key] }));
  const detail = active === null ? null : spots[active];

  function close() {
    select(null);
    opener.current?.focus({ preventScroll: true });
  }
  return (
    <figure className="tlevo-study" aria-label={t.viewer.details}
      onKeyDown={(event) => { if (event.key === "Escape" && detail) close(); }}>
      <div className="dish-stage">
        <svg role="img" aria-label={copy.alt} viewBox="0 0 600 480" width="600" height="480">
          <defs>
            <filter id={prefix + "-shadow"} x="-30%" y="-50%" width="160%" height="200%">
              <feGaussianBlur stdDeviation="13" />
            </filter>
            <filter id={prefix + "-grain"} colorInterpolationFilters="sRGB">
              <feTurbulence type="fractalNoise" baseFrequency=".57" numOctaves="3" seed="22" result="noise" />
              <feColorMatrix in="noise" type="saturate" values="0" result="grey" />
              <feComposite in="grey" in2="SourceGraphic" operator="in" result="texture" />
              <feBlend in="SourceGraphic" in2="texture" mode="soft-light" result="rough" />
              <feComposite in="rough" in2="SourceGraphic" operator="arithmetic" k2=".31" k3=".69" />
            </filter>
          </defs>
          <g filter={`url(#${prefix}-grain)`}>
            {id === "cortado" ? <Cortado prefix={prefix} /> : <Mushrooms prefix={prefix} />}
          </g>
        </svg>
        {spots.map(({ title, point: [x, y] }, index) => (
          <button type="button" key={index} className="tlevo-taste" aria-label={title} title={title}
            aria-expanded={active === index} aria-controls={prefix + "-note"}
            style={{ left: `${x}%`, top: `${y}%` }}
            onClick={(event) => {
              opener.current = event.currentTarget;
              select(active === index ? null : index);
            }}>
            <span aria-hidden="true">+</span>
          </button>
        ))}
      </div>
      <figcaption id={prefix + "-note"} aria-live="polite">
        {detail ? (
          <div className="tlevo-note" key={active}>
            <strong>{detail.title}</strong>
            <p>{detail.description}</p>
            <button type="button" onClick={close} aria-label={t.viewer.closeDetail}>×</button>
          </div>
        ) : (
          <div className="tlevo-study-key" aria-hidden="true">
            {spots.map(({ title }, index) => <span key={index}>{title}</span>)}
          </div>
        )}
      </figcaption>
    </figure>
  );
}

const styles = `
  .tlevo-menu { padding-block: clamp(2rem, 4.5vw, 4.5rem) var(--section-space); }
  .tlevo-menu:focus { outline: none; }
  .tlevo-menu-head, .tlevo-menu-index, .tlevo-filters, .tlevo-pages,
  .tlevo-bag, .tlevo-total, .tlevo-order-heading, .tlevo-row {
    display: flex;
    align-items: center;
  }
  .tlevo-menu-head, .tlevo-menu-index, .tlevo-total, .tlevo-order-heading, .tlevo-row {
    justify-content: space-between;
    gap: 1rem;
  }
  .tlevo-menu-head h2 {
    margin: 0;
    font: 500 clamp(2.25rem, 5.4vw, 4.875rem)/1.05 var(--font-display);
    letter-spacing: -.04em;
  }
  .tlevo-bag {
    flex-shrink: 0;
    gap: .65rem;
    min-height: 2.875rem;
    font-size: .9375rem;
    color: var(--color-honey);
  }
  .tlevo-bag .measure { min-width: 1.25rem; text-align: center; color: var(--color-cream); }
  .tlevo-menu-index {
    margin-top: clamp(1.5rem, 2.75vw, 2.75rem);
    border-bottom: 1px solid var(--color-line);
    min-height: 3.75rem;
    flex-wrap: wrap;
  }
  .tlevo-filters { flex-wrap: wrap; gap: .5rem clamp(1.25rem, 3vw, 3rem); }
  .tlevo-filters button {
    position: relative; padding: .5rem 0;
    min-height: 3.75rem; color: var(--color-oat);
    font-size: .9375rem; font-weight: 500; line-height: 1.35;
  }
  .tlevo-filters button::after {
    content: ""; position: absolute; inset: auto 0 -1px; height: 2px;
    background: var(--color-honey); transform: scaleX(0);
  }
  .tlevo-filters button[aria-pressed="true"] { color: var(--color-honey); }
  .tlevo-filters button[aria-pressed="true"]::after { transform: scaleX(1); }
  .tlevo-pages { gap: .875rem; }
  .tlevo-pages .measure { font-size: .875rem; }
  .tlevo-pages .measure span { color: var(--color-oat); }
  .tlevo-pages button, .tlevo-order-close, .tlevo-note button, .tlevo-remove {
    display: grid; place-items: center; width: 2.75rem; min-height: 2.75rem;
    border-radius: 50%; color: var(--color-oat); flex: none;
  }
  .tlevo-pages button:hover, .tlevo-order-close:hover, .tlevo-note button:hover, .tlevo-remove:hover {
    background: var(--color-walnut); color: var(--color-honey);
  }
  .tlevo-bag:hover, .tlevo-filters button:hover { color: var(--color-cream); }
  .tlevo-selection {
    display: grid; grid-template-columns: minmax(0, 1.06fr) minmax(0, 1fr);
    align-items: center; gap: clamp(2rem, 5.75vw, 6rem);
    padding-top: clamp(1.25rem, 2.6vw, 2.75rem);
  }
  .tlevo-artwork { min-width: 0; }
  .tlevo-artwork .pear-caption > div:first-child { display: none; }
  .tlevo-artwork .pear-caption { justify-content: end; }
  .tlevo-menu-loading { display: grid; place-items: center; color: var(--color-oat); }
  .tlevo-study .dish-stage { aspect-ratio: 5/4; }
  .tlevo-study .dish-stage > svg { width: 100%; height: auto; display: block; }
  .tlevo-taste {
    position: absolute; display: grid; place-items: center; transform: translate(-50%, -50%);
    width: 2.875rem; height: 2.875rem; border-radius: 50%;
  }
  .tlevo-taste span {
    display: grid; place-items: center; width: 1.625rem; height: 1.625rem;
    background: #201408c9; color: #fff7ed; border-radius: 50%; border: 1px solid #fff1d8;
    box-shadow: 0 0 0 5px #fff2dc30, 0 2px 10px #180c044d;
    font-size: 1.1875rem; line-height: 1;
  }
  .tlevo-taste:is(:hover, :focus-visible, [aria-expanded=true]) span {
    color: var(--color-espresso); background: var(--color-cream);
  }
  .tlevo-taste[aria-expanded=true] span { transform: rotate(45deg); }
  .tlevo-study figcaption { position: relative; margin-inline: 4%; min-height: 4.875rem; }
  .tlevo-study-key {
    display: flex; align-items: center; justify-content: center;
    flex-wrap: wrap; gap: .45rem 1rem; padding-top: 1rem;
    border-top: 1px solid var(--color-line); color: var(--color-oat);
    font-size: .875rem; line-height: 1.35;
  }
  .tlevo-study-key span + span::before {
    content: ""; display: inline-block; width: .25rem; height: .25rem;
    border-radius: 100%; margin: 0 1rem .18em 0; background: var(--color-brass);
  }
  .tlevo-note {
    position: relative; padding: .875rem 2.875rem .875rem 1rem;
    font-size: .9375rem; line-height: 1.45;
    border-left: 2px solid var(--color-brass);
    background: var(--color-roast);
  }
  .tlevo-note strong { color: var(--color-honey); display: block; margin-bottom: .25rem; }
  .tlevo-note button { position: absolute; right: .125rem; top: .125rem; font-size: 1.375rem; }
  .tlevo-feedback {
    position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden;
    clip-path: inset(50%); white-space: nowrap;
  }
  .tlevo-order {
    width: min(34rem, 100% - 2rem); max-width: none; margin: auto;
    max-height: calc(100dvh - 2rem); overflow-y: auto; overscroll-behavior: contain;
    padding: clamp(1rem, 3vw, 2rem); color: var(--color-cream);
    box-shadow: 0 1.5rem 6rem #0007;
  }
  .tlevo-order::backdrop { background: #0b0806bf; backdrop-filter: blur(6px); }
  html:has(.tlevo-order[open]) { overflow: hidden; }
  .tlevo-order h3 { font: 500 clamp(1.65rem, 5vw, 2.4rem)/1.1 var(--font-display); }
  .tlevo-order-close, .tlevo-remove { font-size: 1.5rem; }
  .tlevo-order-heading { margin-bottom: 1rem; }
  .tlevo-order ul { list-style: none; padding: 0; }
  .tlevo-row { padding: 1rem 0; border-top: 1px solid var(--color-line); gap: .5rem; }
  .tlevo-row > div:first-child { flex: 1; }
  .tlevo-row strong { font-size: 1rem; font-weight: 550; line-height: 1.4; display: block; }
  .tlevo-row .measure { color: var(--color-oat); font-size: .9rem; }
  .tlevo-total { padding-top: 1rem; border-top: 1px solid var(--color-line); }
  .tlevo-total .measure { color: var(--color-honey); font-size: 1.25rem; }
  .tlevo-order p { margin-top: .625rem; color: var(--color-oat); font-size: .9375rem; }
  .tlevo-order .button { width: 100%; margin-top: 1.5rem; }
  @media (prefers-reduced-motion: no-preference) {
    .tlevo-selection, .tlevo-note, .tlevo-order[open] { animation: tlevo-enter .38s var(--ease-settle); }
    .tlevo-taste span, .tlevo-filters button::after { transition: transform .3s var(--ease-settle); }
    .tlevo-menu button { transition: background-color .18s, color .18s, transform .24s var(--ease-settle); }
  }
  @media (min-width: 58.001rem) and (max-height: 52rem) {
    .tlevo-menu { padding-top: 1.375rem; }
    .tlevo-menu-head h2 { font-size: clamp(2.5rem, 7.2svh, 3.75rem); }
    .tlevo-menu-index { margin-top: .875rem; min-height: 3.125rem; }
    .tlevo-filters button { min-height: 3.125rem; }
    .tlevo-selection { padding-top: .875rem; }
    .tlevo-artwork { width: min(100%, 66svh); justify-self: center; }
    .tlevo-study figcaption { min-height: 3rem; }
  }
  @media (min-width: 30.001rem) {
    .tlevo-row .tlevo-stepper:last-child { margin-inline-end: 3.25rem; }
  }
  @media (max-width: 58rem) {
    .tlevo-menu { max-width: 42rem; }
    .tlevo-selection { grid-template-columns: minmax(0, 1fr); gap: 0; padding-top: .75rem; }
    .tlevo-artwork { width: min(100%, 31rem); justify-self: center; }
    .tlevo-menu-index { border: 0; gap: .375rem; }
    .tlevo-filters { flex: 1 1 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 1rem; }
    .tlevo-filters button { border-bottom: 1px solid var(--color-line); min-height: 3rem; }
    .tlevo-pages { justify-content: center; width: 100%; }
    .tlevo-study figcaption { min-height: 2.75rem; margin: 0; }
    .tlevo-study-key { font-size: .8125rem; gap: .375rem .625rem; }
    .tlevo-study-key span + span::before { margin-right: .625rem; }
    .tlevo-bag > span:first-of-type { display: none; }
  }
  @media (max-width: 30rem) {
    .tlevo-filters { column-gap: .5rem; }
    .tlevo-filters button { font-size: .84rem; text-wrap: balance; }
    .tlevo-menu-head { gap: .5rem; }
    .tlevo-menu-head h2 { font-size: clamp(1.95rem, 8vw, 2.35rem); }
    .tlevo-bag { gap: .375rem; }
    .tlevo-order-heading { gap: .25rem; }
    .tlevo-row { flex-wrap: wrap; }
    .tlevo-row > div:first-child { flex-basis: 100%; display: flex; align-items: baseline; justify-content: space-between; gap: .5rem; }
    .tlevo-row > div:first-child .measure { white-space: nowrap; }
  }
`;

function Arrow({ back }: { back: boolean }) {
  return (
    <svg width="25" height="20" viewBox="0 0 25 20" fill="none" stroke="currentColor" strokeWidth="1.4"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={back ? "M23 10H2m7-7-7 7 7 7" : "M2 10h21m-7-7 7 7-7 7"} />
    </svg>
  );
}

type Category = CategoryId | "all";
const filters: readonly Category[] = ["all", ...CATEGORIES];
const number = (value: number) => String(value).padStart(2, "0");

interface MenuProps {
  readonly scenes?: Partial<Record<DishId, ReactNode>>;
}

interface OrderNotice extends PreorderItem {
  readonly added: boolean;
  readonly order: PreorderQuote;
}

export function Menu({ scenes }: MenuProps) {
  const { t, locale } = useLocale();
  const [category, setCategory] = useState<Category>("all");
  const [index, setIndex] = useState(0);
  const { items, portions, quote, setQuantity: updateQuantity } = usePreorder();
  const [notice, setNotice] = useState<OrderNotice | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dismiss = useRef<HTMLButtonElement>(null);
  const heading = useId(), orderTitle = useId();
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4_000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const selection = getDishes(category);
  const dish = selection[index];
  if (!dish) return null;

  const quantity = items.find((item) => item.dishId === dish.id)?.quantity ?? 0;
  const total = formatPrice(locale, quote.totalKopiyky);
  const count = formatCount(locale, "portions", portions);
  // Changes made in the booking form invalidate this announcement immediately.
  const message = notice?.order === quote ? [
    t.dishes[notice.dishId].name,
    notice.quantity === 0 ? t.preorder.removed : notice.added ? t.menu.added
      : formatCount(locale, "portions", notice.quantity),
    total,
  ].join(" · ") : "";

  function choose(next: Category) {
    if (next === category) return;
    const current = getDishes(next).findIndex((entry) => entry.id === dish?.id);
    setCategory(next);
    setIndex(Math.max(0, current));
  }

  function change(id: DishId, amount: number) {
    const added = amount > 0 && !items.some((item) => item.dishId === id);
    if (updateQuantity(id, amount)) {
      setNotice({ dishId: id, quantity: amount, added, order: snapshot() });
    }
    if (!amount && dialog.current?.open) dismiss.current?.focus({ preventScroll: true });
  }

  const review = () => {
    setNotice(null);
    dialog.current?.showModal();
  };
  const close = () => dialog.current?.close();

  return (
    <section id="menu" className="frame tlevo-menu" aria-labelledby={heading} tabIndex={-1}>
      <style href="tlevo-menu" precedence="components">{styles}</style>
      <div className="tlevo-menu-head">
        <h2 id={heading}>{t.menu.title}</h2>
        <button type="button" className="tlevo-bag" onClick={review} aria-haspopup="dialog"
          aria-label={`${t.menu.viewOrder} · ${count}`}>
          <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4.5 7.5h15L21 21H3L4.5 7.5ZM8 10V6a4 4 0 0 1 8 0v4" />
          </svg>
          <span>{t.menu.viewOrder}</span>
          <span className="measure">{portions}</span>
        </button>
      </div>
      <div className="tlevo-menu-index">
        <div className="tlevo-filters" role="group" aria-label={t.menu.categories}>
          {filters.map((filter) => (
            <button key={filter} type="button" aria-pressed={category === filter} onClick={() => choose(filter)}>
              {filter === "all" ? t.menu.all : t.categories[filter]}
            </button>
          ))}
        </div>
        {selection.length > 1 && (
          <div className="tlevo-pages">
            <button type="button" aria-label={t.menu.previous}
              onClick={() => setIndex((i) => (i + selection.length - 1) % selection.length)}>
              <Arrow back />
            </button>
            <div className="measure" aria-hidden="true">{number(index + 1)} <span>/ {number(selection.length)}</span></div>
            <button type="button" aria-label={t.menu.next}
              onClick={() => setIndex((i) => (i + 1) % selection.length)}>
              <Arrow back={false} />
            </button>
          </div>
        )}
      </div>
      <div className="tlevo-feedback" role="status" aria-atomic="true">{t.dishes[dish.id].name}</div>
      <div className="tlevo-selection" key={dish.id}>
        <div className="tlevo-artwork">
          {scenes?.[dish.id] ?? (dish.id === "pear" ? <PearScene /> : <DishIllustration id={dish.id} />)}
        </div>
        <DishCard dish={dish} quantity={quantity} changeAction={(next) => change(dish.id, next)} reviewAction={review} />
      </div>
      <div className="tlevo-feedback" role="status" aria-atomic="true">{message}</div>
      <dialog className="tlevo-order surface" ref={dialog} aria-labelledby={orderTitle} onClose={() => setNotice(null)}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (event.clientX < bounds.left || event.clientX > bounds.right ||
              event.clientY < bounds.top || event.clientY > bounds.bottom) close();
        }}>
        <div className="tlevo-order-heading">
          <h3 id={orderTitle}>{t.preorder.title}</h3>
          <button type="button" ref={dismiss} className="tlevo-order-close" aria-label={t.common.close} onClick={close}>×</button>
        </div>
        {portions === 0 ? (
          <>
            <p>{t.preorder.empty}</p>
            <button type="button" className="button" onClick={close}>{t.preorder.browse}</button>
          </>
        ) : (
          <>
            <ul>
              {quote.preorder.map(({ dishId, quantity: amount, unitPriceKopiyky }) => {
                const name = t.dishes[dishId].name;
                return (
                  <li key={dishId} className="tlevo-row">
                    <div>
                      <strong>{name}</strong>
                      <span className="measure">{formatPrice(locale, amount * unitPriceKopiyky)}</span>
                    </div>
                    <PortionControl name={name} quantity={amount} changeAction={(next) => change(dishId, next)} />
                    {amount > 1 && (
                      <button className="tlevo-remove" type="button" aria-label={`${t.preorder.remove} · ${name}`}
                        onClick={() => change(dishId, 0)}>×</button>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className="tlevo-total">
              <span>{t.preorder.total} · {count}</span>
              <span className="measure">{total}</span>
            </div>
            <p>{t.menu.preparation} · <span className="measure">{quote.preparationMinutes} {t.units.minutes}</span></p>
            <a href="#booking" className="button" onClick={close}>{t.hero.book}<Arrow back={false} /></a>
          </>
        )}
        <div className="tlevo-feedback" role="status" aria-atomic="true">{message}</div>
      </dialog>
    </section>
  );
}
