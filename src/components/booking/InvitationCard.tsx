"use client";

import { useEffect, useId, useRef, useState } from "react";
import { TABLES } from "@/data/hall";
import { dictionaries, formatCount, formatPrice, formatVisitDate } from "@/i18n/dictionaries";
import { useLocale } from "@/providers/LocaleProvider";
import type { BookingConfirmation, Locale } from "@/types/bistro";

interface InvitationProps {
  readonly booking: BookingConfirmation;
  readonly onDoneAction: () => void;
}

function details(booking: BookingConfirmation, locale: Locale) {
  const { date, time, guestName, guests, wishes, tableId, preorder, totalKopiyky } = booking;
  const t = dictionaries[locale], copy = t.invitation;
  const table = TABLES[tableId];
  const fields = [
    { label: copy.visit, value: `${formatVisitDate(locale, date)} · ${time}` },
    { label: copy.table, value: `№${tableId} · ${t.tables[tableId]} · ${t.zones[table.zone]}` },
    { label: copy.guest, value: guestName },
    { label: copy.party, value: formatCount(locale, "guests", guests) },
  ];
  if (wishes) fields.push({ label: copy.wishes, value: wishes });
  const lines = preorder.map(({ dishId, quantity, unitPriceKopiyky }) => ({
    name: `${quantity} × ${t.dishes[dishId].name}`,
    amount: formatPrice(locale, quantity * unitPriceKopiyky),
  }));
  return { fields, lines, total: formatPrice(locale, totalKopiyky) };
}

// Measure before allocating the final bitmap so even long wishes fit the saved card.
async function renderTicket(booking: BookingConfirmation, locale: Locale) {
  await document.fonts.ready;
  const t = dictionaries[locale], copy = t.invitation;
  const { fields, lines, total } = details(booking, locale);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  const ctx = context;

  const width = 640, margin = 52, right = width - margin;
  const cream = "#f5eadb", brass = "#e6bd88", oat = "#cbbba9";
  const sans = '"Manrope Variable", "Segoe UI", sans-serif';
  const mono = '"IBM Plex Mono", Consolas, monospace';
  const serif = '"Cormorant Garamond", Georgia, serif';
  const paint: Array<() => void> = [];
  let y = 65;

  function text(value: string, font: string, color: string, x = margin, align: CanvasTextAlign = "left") {
    const baseline = y;
    paint.push(() => {
      ctx.font = font;
      ctx.textAlign = align;
      ctx.fillStyle = color;
      ctx.fillText(value, x, baseline);
    });
  }

  function wrap(value: string, limit: number, font: string, gap: number) {
    ctx.font = font;
    let line = "";
    for (const word of value.trim().split(/\s+/u)) {
      const next = line ? line + " " + word : word;
      if (ctx.measureText(next).width <= limit) { line = next; continue; }
      if (line) { text(line, font, cream); y += gap; }
      line = "";
      for (const char of word) {
        if (line && ctx.measureText(line + char).width > limit) {
          text(line, font, cream);
          y += gap;
          line = "";
        }
        line += char;
      }
    }
    text(line, font, cream);
    y += gap;
  }

  function rule() {
    const top = y;
    paint.push(() => {
      ctx.fillStyle = "#816347";
      ctx.fillRect(margin, top, right - margin, 1);
      ctx.fillStyle = brass;
      ctx.save();
      ctx.translate(width / 2, top);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    });
  }

  text(t.brand, "600 46px " + serif, brass, width / 2, "center");
  y += 37;
  text(copy.confirmed, "500 18px " + sans, cream, width / 2, "center");
  y += 28;
  rule();
  y += 46;
  text(copy.code, "500 17px " + sans, oat);
  text(booking.code, "500 25px " + mono, brass, right, "right");
  y += 27;
  rule();
  y += 38;
  for (const { label, value } of fields) {
    text(label, "500 16px " + sans, oat);
    y += 30;
    wrap(value, right - margin, "500 21px " + sans, 30);
    y += 13;
  }
  rule();
  y += 40;
  text(lines.length ? copy.preorder : t.preorder.none, "500 18px " + sans, brass);
  if (lines.length) y += 32;
  for (const line of lines) {
    const priceFont = "500 18px " + mono;
    ctx.font = priceFont;
    text(line.amount, priceFont, cream, right, "right");
    wrap(line.name, right - margin - ctx.measureText(line.amount).width - 20, "500 18px " + sans, 27);
    y += 5;
  }
  if (lines.length) {
    y += 8;
    text(copy.total, "600 18px " + sans, cream);
    text(total, "600 20px " + mono, brass, right, "right");
  }
  y += 32;
  rule();
  y += 41;
  text(copy.hint, "400 16px " + sans, oat, width / 2, "center");
  const height = y + 46;
  canvas.width = width * 2;
  canvas.height = height * 2;
  ctx.scale(2, 2);
  const paper = ctx.createLinearGradient(0, 0, width, height);
  paper.addColorStop(0, "#37291f");
  paper.addColorStop(.52, "#201914");
  paper.addColorStop(1, "#171210");
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = "#aa8458";
  ctx.strokeRect(15, 15, width - 30, height - 30);
  for (const draw of paint) draw();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("PNG unavailable")), "image/png");
  });
}

export function InvitationCard({ booking, onDoneAction }: InvitationProps) {
  const { t, locale } = useLocale();
  const copy = t.invitation;
  const { fields, lines, total } = details(booking, locale);
  const title = useId();
  const card = useRef<HTMLElement>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ locale: Locale; key: "saved" | "saveError" } | null>(null);

  useEffect(() => {
    card.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: "start" });
  }, []);

  async function download() {
    setMessage(null);
    setSaving(true);
    try {
      const blob = await renderTicket(booking, locale);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `TLEVO-${booking.code.slice(1)}-${locale.toUpperCase()}.png`;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(link.href), 30_000);
      }
      setMessage({ locale, key: "saved" });
    } catch {
      setMessage({ locale, key: "saveError" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="tlevo-ticket" ref={card} tabIndex={-1} aria-labelledby={title}>
      <style href="tlevo-ticket" precedence="components">{styles}</style>
      <div className="tlevo-ticket-paper">
        <header>
          <div className="tlevo-ticket-check">
            <svg aria-hidden="true" width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor">
              <circle cx="14" cy="14" r="12" /><path d="m8 14 4 4 8-9" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            {copy.confirmed}
          </div>
          <h2 id={title}>{copy.title}</h2>
        </header>
        <div className="tlevo-ticket-code">
          <span>{copy.code}</span><strong className="measure">{booking.code}</strong>
        </div>
        <dl>
          {fields.map(({ label, value }) => (
            <div key={label}><dt>{label}</dt><dd dir="auto">{value}</dd></div>
          ))}
        </dl>
        <div className="tlevo-ticket-order">
          {lines.length ? (
            <>
              <h3>{copy.preorder}</h3>
              <ul>
                {lines.map(({ name, amount }) => (
                  <li key={name}><span>{name}</span><span className="measure">{amount}</span></li>
                ))}
              </ul>
              <div><strong>{copy.total}</strong><strong className="measure">{total}</strong></div>
            </>
          ) : <span>{t.preorder.none}</span>}
        </div>
        <p>{copy.hint}</p>
      </div>
      <div className="actions">
        <button type="button" className="button" onClick={download} disabled={saving} aria-busy={saving}>
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor"
            strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4" />
          </svg>
          {saving ? t.common.loading : copy.save}
        </button>
        <button type="button" className="button button--quiet" onClick={onDoneAction}>{copy.done}</button>
      </div>
      <div role="status" className="tlevo-ticket-message">
        {message?.locale === locale ? copy[message.key] : null}
      </div>
    </article>
  );
}

const styles = `
  .tlevo-ticket {
    margin-inline: auto; max-width: 44rem; outline: none; scroll-margin-block-start: 1rem;
    --ticket-pad: clamp(1.125rem, 4vw, 2.75rem);
  }
  .tlevo-ticket-paper {
    position: relative; isolation: isolate; padding: var(--ticket-pad); border: 1px solid #bc956062;
    background: radial-gradient(ellipse at 50% -10%, #72402163, transparent 54%),
      linear-gradient(132deg, #28211b, #1a1512);
    box-shadow: inset 0 0 0 5px #201913, inset 0 0 0 6px #af875742, 0 2rem 5rem #0704025e;
    border-radius: 1.25rem; color: var(--color-cream); overflow: hidden;
  }
  .tlevo-ticket-paper header, .tlevo-ticket-paper p, .tlevo-ticket-message { text-align: center; }
  .tlevo-ticket-check, .tlevo-ticket-code, .tlevo-ticket-order li, .tlevo-ticket-order > div {
    display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between;
    gap: .5rem 1rem; font-size: .9375rem;
  }
  .tlevo-ticket-check {
    color: var(--color-honey); justify-content: center; gap: .625rem;
    font-size: .875rem; font-weight: 550;
  }
  .tlevo-ticket h2 {
    margin: 1rem auto 1.625rem; font: 500 clamp(2rem, 4vw, 3rem)/1.04 var(--font-display);
    text-wrap: balance; letter-spacing: -.035em;
  }
  .tlevo-ticket-code {
    position: relative; padding-block: .9375rem; border-block: 1px dashed #d3a67066;
    color: var(--color-oat); font-size: .875rem;
  }
  .tlevo-ticket-code::before, .tlevo-ticket-code::after {
    content: ""; position: absolute; bottom: -.6875rem; width: 1.375rem; height: 1.375rem;
    border-radius: 50%; background: var(--color-espresso); border: 1px solid #aa815671;
  }
  .tlevo-ticket-code::before { right: calc(100% + var(--ticket-pad) - .6875rem); }
  .tlevo-ticket-code::after { left: calc(100% + var(--ticket-pad) - .6875rem); }
  .tlevo-ticket-code strong { font-size: clamp(1.125rem, 2.1vw, 1.5rem); color: var(--color-honey); }
  .tlevo-ticket dl {
    display: grid; grid-template-columns: repeat(2, minmax(0,1fr));
    gap: 1rem 1.5rem; margin-block: 1.5rem;
  }
  .tlevo-ticket dl > div:last-child:nth-child(odd) { grid-column: 1/-1; }
  .tlevo-ticket dt, .tlevo-ticket p, .tlevo-ticket-message, .tlevo-ticket-order > span {
    font-size: .875rem; color: var(--color-oat);
  }
  .tlevo-ticket dd { margin: .2rem 0 0; font-weight: 550; line-height: 1.5; }
  .tlevo-ticket-order { padding-block: 1.125rem; border-block: 1px solid var(--color-line); }
  .tlevo-ticket-order h3 { font: 500 1.625rem/1.15 var(--font-display); margin-bottom: .75rem; }
  .tlevo-ticket-order ul { padding: 0; margin: 0; list-style: none; }
  .tlevo-ticket-order li { gap: .125rem 1rem; margin-bottom: .5rem; }
  .tlevo-ticket-order li span:first-child { flex: 1 1 10rem; }
  .tlevo-ticket-order .measure { margin-left: auto; }
  .tlevo-ticket-order > div { color: var(--color-honey); margin-top: .875rem; }
  .tlevo-ticket p { margin-top: 1.25rem; }
  .tlevo-ticket .actions { justify-content: center; margin-top: 1.5rem; }
  .tlevo-ticket-message { min-height: 1.5rem; margin-top: .75rem; }
  @media (max-width: 38rem) {
    .tlevo-ticket dl { grid-template-columns: minmax(0,1fr); gap: .75rem; margin-block: 1.125rem; }
    .tlevo-ticket-code { justify-content: center; gap: .125rem .875rem; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .tlevo-ticket-paper { animation: tlevo-enter .55s var(--ease-settle) backwards; }
  }
`;
