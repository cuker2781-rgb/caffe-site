"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { InvitationCard } from "@/components/booking/InvitationCard";
import { VisitPicker, initialVisit, resolveVisit, type VisitDay, type VisitSelection } from "@/components/booking/VisitPicker";
import { PortionControl } from "@/components/menu/DishCard";
import { usePreorder } from "@/components/menu/Menu";
import { getBistroClock, isServiceTime, isTableId, TABLES } from "@/data/hall";
import { isDishId, quotePreorder } from "@/data/menu";
import { formatCount, formatPrice, formatVisitDate } from "@/i18n/dictionaries";
import { useLocale } from "@/providers/LocaleProvider";
import type {
  BookingConfirmation, BookingError, BookingRequest, BookingResult, HallSnapshot, VisitDate,
} from "@/types/bistro";

const endpoint = "/api/bookings";

function newRequestId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

interface BookingFormProps {
  readonly onHallAction?: (snapshot: HallSnapshot | null) => void;
}

function useAvailability(date: VisitDate | null, paused: boolean, onHall: BookingFormProps["onHallAction"]) {
  const [day, setDay] = useState<VisitDay | null>(null);
  const [revision, update] = useState(0);
  const report = useRef(onHall);
  useEffect(() => { report.current = onHall; }, [onHall]);

  useEffect(() => {
    if (paused) return;
    let disposed = false;
    let active: AbortController | null = null;
    setDay(date ? { date, status: "loading" } : null);

    async function refresh() {
      if (disposed || active || document.hidden) return;
      const controller = new AbortController();
      active = controller;
      const timeout = window.setTimeout(() => controller.abort(), 12_000);
      try {
        const response = await fetch(date ? `${endpoint}?date=${date}` : endpoint, {
          cache: "no-store", signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data: { ok: boolean; hall: HallSnapshot; day?: VisitDay } = await response.json();
        if (disposed) return;
        if (!data.ok || !data.hall || !Number.isInteger(data.hall.availableTables)) throw new Error();
        if (date) {
          const next = data.day;
          if (next?.date !== date || next.status !== "ready" || !Array.isArray(next.reservations) ||
              !next.reservations.every((r) => r.date === date && isTableId(r.tableId) && isServiceTime(r.time))) {
            throw new Error();
          }
          setDay(next);
        }
        report.current?.(data.hall);
      } catch {
        if (!disposed) {
          if (date) setDay({ date, status: "error" });
          report.current?.(null);
        }
      } finally {
        window.clearTimeout(timeout);
        active = null;
      }
    }

    void refresh();
    const timer = window.setInterval(refresh, 25_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      disposed = true;
      active?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [date, revision, paused]);

  return { day: day?.date === date ? day : null, refresh: () => update((n) => n + 1) };
}

function matchesRequest(booking: BookingConfirmation, request: BookingRequest) {
  if (!booking || !/^#[0-9A-F]{12}$/.test(booking.code) ||
      booking.date !== request.date || booking.time !== request.time ||
      booking.tableId !== request.tableId || booking.guests !== request.guests ||
      booking.guestName !== request.guestName || (booking.wishes ?? "") !== (request.wishes ?? "") ||
      !Array.isArray(booking.preorder) || booking.preorder.length !== request.preorder.length) return false;
  let sum = 0;
  const remaining = new Map(request.preorder.map(({ dishId, quantity }) => [dishId, quantity]));
  for (const { dishId, quantity, unitPriceKopiyky } of booking.preorder) {
    if (!isDishId(dishId) || !remaining.has(dishId) || remaining.get(dishId) !== quantity ||
        !Number.isSafeInteger(unitPriceKopiyky) || unitPriceKopiyky < 0) return false;
    remaining.delete(dishId);
    sum += quantity * unitPriceKopiyky;
  }
  return Number.isSafeInteger(sum) && sum === booking.totalKopiyky;
}

export function BookingForm({ onHallAction }: BookingFormProps = {}) {
  const { t, locale } = useLocale();
  const order = usePreorder();
  const [visit, setVisit] = useState<VisitSelection>(initialVisit);
  const [name, setName] = useState("");
  const [wishes, setWishes] = useState("");
  const [include, setInclude] = useState(true);
  const [error, setError] = useState<BookingError | null>(null);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const [attempt, setAttempt] = useState<BookingRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const locked = attempt !== null || busy;
  const inFlight = useRef(false);
  const latestItems = useRef(order.items);
  useEffect(() => { latestItems.current = order.items; }, [order.items]);
  const { date, time, tableId, guests } = visit;
  const { day, refresh } = useAvailability(confirmation ? null : date, locked, onHallAction);
  const quote = (attempt && quotePreorder(attempt.preorder)) || order.quote;
  const withFood = include && quote.preorder.length > 0;
  const prep = withFood ? quote.preparationMinutes : 0;
  const section = useRef<HTMLElement>(null);
  const nameField = useRef<HTMLInputElement>(null);
  const wishesField = useRef<HTMLTextAreaElement>(null);
  const title = useId(), nameProblem = useId(), noteProblem = useId();
  const reviewError = error !== "invalidName" && error !== "longWishes" ? error : null;
  const selected = tableId ? TABLES[tableId] : null;

  function changeVisit(next: VisitSelection) {
    setVisit(next);
    setError((current) => current === "invalidName" || current === "longWishes" ? current : null);
  }

  function dismiss() {
    setName("");
    setWishes("");
    setVisit(initialVisit);
    setInclude(true);
    setError(null);
    setConfirmation(null);
    section.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView({ block: "start" });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    let request = attempt;
    // A retry must replay the original payload even if the server has already filled the slot.
    if (!request) {
      const guestName = name.trim().normalize("NFC");
      const note = wishes.trim().replace(/\r\n?/g, "\n").normalize("NFC");
      const now = new Date();
      if (!date || date < getBistroClock(now).date) return setError("invalidDate");
      if (!time) return setError("invalidTime");
      if (!tableId) return setError("missingTable");
      if (day?.status !== "ready") return setError("network");
      if (!resolveVisit(visit, day, prep, now).validTable) {
        const later = resolveVisit(visit, day, 0, now);
        setError(later.validTable ? "tooLate" : later.availability ? "tableTaken" : "invalidTime");
        refresh();
        return;
      }
      if (!/\p{L}/u.test(guestName) || guestName.length > 80 || /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(guestName)) {
        setError("invalidName");
        nameField.current?.focus();
        return;
      }
      if (note.length > 500 || /[\p{Cc}\p{Cs}]/u.test(note.replace(/[\n\t]/g, ""))) {
        setError("longWishes");
        wishesField.current?.focus();
        return;
      }
      if (withFood && order.items.some((item) => item.quantity > 99)) return setError("invalidPreorder");
      request = {
        requestId: newRequestId(), date, time, tableId, guests, guestName,
        ...(note && { wishes: note }), preorder: withFood ? order.items : [],
      };
    }
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setAttempt(request);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request), signal: controller.signal, cache: "no-store",
      });
      const result: BookingResult = await response.json();
      if (!result.ok) {
        if (response.status < 500) setAttempt(null);
        setError(Object.hasOwn(t.errors, result.error) ? result.error : "server");
        if (result.error === "tableTaken") {
          setVisit({ ...visit, tableId: null });
        } else if (result.error === "invalidTime" || result.error === "tooLate") {
          setVisit({ ...visit, tableId: null, time: null });
        }
        return;
      }
      if (!response.ok || !matchesRequest(result.booking, request)) {
        setError("server");
        return;
      }
      setConfirmation(result.booking);
      setAttempt(null);
      if (request.preorder.length && JSON.stringify(latestItems.current) === JSON.stringify(request.preorder)) {
        order.clear();
      }
    } catch {
      setError("network");
    } finally {
      window.clearTimeout(timeout);
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="frame tlevo-booking" id="booking" aria-label={t.nav.booking} ref={section} tabIndex={-1}>
      <style href="tlevo-booking" precedence="components">{styles}</style>
      {confirmation ? (
        <InvitationCard booking={confirmation} onDoneAction={dismiss} />
      ) : (
        <form method="post" onSubmit={submit} noValidate aria-labelledby={title} aria-busy={busy}>
          <h2 id={title}>{t.booking.title}</h2>
          <VisitPicker value={visit} day={day} disabled={locked} preparationMinutes={prep}
            onChangeAction={changeVisit} refreshAction={refresh} />

          <div className="tlevo-booking-details">
            <div className="tlevo-guest">
              <label>
                <span>{t.booking.guestName}</span>
                <input className="field" autoComplete="given-name" required maxLength={80}
                  value={name} ref={nameField} disabled={locked} placeholder={t.booking.nameHint}
                  aria-invalid={error === "invalidName"} aria-describedby={error === "invalidName" ? nameProblem : undefined}
                  onChange={(event) => { setName(event.target.value); setError(null); }} />
              </label>
              <div id={nameProblem} role="alert">{error === "invalidName" && t.errors.invalidName}</div>
              <label>
                <span>{t.booking.wishes}<small>{t.common.optional}</small></span>
                <textarea className="field" rows={3} maxLength={500} value={wishes} ref={wishesField}
                  placeholder={t.booking.wishesHint} disabled={locked} aria-invalid={error === "longWishes"}
                  aria-describedby={error === "longWishes" ? noteProblem : undefined}
                  onChange={(event) => { setWishes(event.target.value); setError(null); }} />
              </label>
              <div id={noteProblem} role="alert">{error === "longWishes" && t.errors.longWishes}</div>
              <div className="tlevo-note-count measure">{wishes.length} / 500</div>
            </div>

            <fieldset className="tlevo-booking-food" disabled={locked}>
              <legend>{t.preorder.title}</legend>
              {quote.preorder.length > 0 ? (
                <>
                  <label className="tlevo-include">
                    <input type="checkbox" role="switch" checked={include}
                      onChange={(event) => { setInclude(event.target.checked); setError(null); }} />
                    <span aria-hidden="true" />
                    {t.preorder.include}
                  </label>
                  {withFood && (
                    <ul>
                      {quote.preorder.map(({ dishId, quantity, unitPriceKopiyky }) => (
                        <li key={dishId}>
                          <span>{t.dishes[dishId].name}</span>
                          <div>
                            <PortionControl quantity={quantity} name={t.dishes[dishId].name}
                              changeAction={(next) => {
                                if (next > 99 && next > quantity) return setError("invalidPreorder");
                                order.setQuantity(dishId, next);
                                setError(null);
                              }} />
                            <span className="measure">{formatPrice(locale, unitPriceKopiyky * quantity)}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : <p>{t.preorder.empty}</p>}
              {!locked && <a href="#menu">{t.preorder.browse}<span aria-hidden="true">↗</span></a>}
            </fieldset>
          </div>

          <div className="tlevo-review surface">
            <div>
              <h3>{t.booking.review}</h3>
              <div className="tlevo-recap" aria-live="polite">
                {date && time ? (
                  <span>{formatVisitDate(locale, date)} · <time className="measure" dateTime={time}>{time}</time>
                    {" · "}{formatCount(locale, "guests", guests)}</span>
                ) : <a href="#booking">{t.floor.needSlot}</a>}
                {selected ? (
                  <span>{t.floor.table} <span className="measure">№{selected.id}</span> · {t.tables[selected.id]}
                    {" · "}{t.zones[selected.zone]}</span>
                ) : time ? <a href="#booking">{t.errors.missingTable}</a> : null}
                <span>{withFood ? (
                  <>{t.preorder.total} · <strong className="measure">{formatPrice(locale, quote.totalKopiyky)}</strong></>
                ) : t.preorder.none}</span>
              </div>
            </div>
            <div className="tlevo-submit">
              <div role="alert">{reviewError && t.errors[reviewError]}</div>
              {day?.status === "error" && !locked ? (
                <button className="button button--quiet" type="button" onClick={refresh}>{t.floor.refresh}</button>
              ) : (
                <button type="submit" className="button" disabled={busy || (!attempt && day?.status !== "ready")}>
                  {busy ? t.booking.submitting : attempt ? t.common.retry : t.booking.confirm}
                  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 12h16m-7-7 7 7-7 7" />
                  </svg>
                </button>
              )}
              {attempt && !busy && (
                <button className="button button--quiet" type="button"
                  onClick={() => { setAttempt(null); setError(null); }}>{t.common.back}</button>
              )}
            </div>
          </div>
        </form>
      )}
    </section>
  );
}

const styles = `
  .tlevo-booking {
    margin-block: var(--section-space); container: booking / inline-size; outline: none;
  }
  .tlevo-booking form > h2 {
    margin: 0 0 clamp(1.875rem, 3.5vw, 3.5rem); font-size: clamp(2.375rem, 5.4vw, 4.875rem);
    font-weight: 500; line-height: 1.04; letter-spacing: -.04em;
  }
  .tlevo-booking-details {
    display: grid; grid-template-columns: minmax(0,.86fr) minmax(0,1.14fr);
    gap: clamp(2rem,6cqw,6rem); margin-block: clamp(1.625rem, 4cqw, 3.75rem) 2rem;
    padding-top: clamp(1.625rem, 4cqw, 3.5rem); border-top: 1px solid var(--color-line);
  }
  .tlevo-guest label { display: block; }
  .tlevo-guest label ~ label { margin-top: 1.25rem; }
  .tlevo-guest .field { scroll-margin-block: 2.5rem; }
  .tlevo-guest [role=alert]:not(:empty) { margin-top: .375rem; font-size: .875rem; color: var(--color-clay); }
  .tlevo-guest label > span {
    display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap;
    gap: .125rem .75rem; margin-bottom: .625rem; font-size: .9375rem; font-weight: 550;
  }
  .tlevo-guest small, .tlevo-note-count { color: var(--color-oat); font-size: .8125rem; font-weight: 400; }
  .tlevo-note-count { margin-top: .25rem; text-align: end; }
  .tlevo-booking-food { min-width: 0; margin: 0; border: 0; padding: 0; align-self: start; }
  .tlevo-booking-food legend, .tlevo-review h3 {
    padding: 0; font: 500 clamp(1.875rem,3cqw,2.625rem)/1.1 var(--font-display);
    letter-spacing: -.03em; margin: 0 0 .875rem;
  }
  .tlevo-booking-food p { color: var(--color-oat); max-width: 37ch; }
  .tlevo-booking-food > a, .tlevo-recap a { color: var(--color-honey); text-decoration: underline; }
  .tlevo-booking-food > a {
    display: inline-flex; align-items: center; gap: .5rem; min-height: 2.875rem; margin-top: .5rem;
    font-weight: 550; font-size: .9375rem;
  }
  .tlevo-booking-food > a span { font-size: 1.125rem; }
  .tlevo-include {
    display: flex; position: relative; align-items: center; gap: .75rem;
    cursor: pointer; min-height: 2.875rem; font-size: .9375rem;
  }
  .tlevo-include input { position: absolute; width: 2.875rem; height: 2.875rem; opacity: 0; }
  .tlevo-include span {
    width: 2.875rem; height: 1.625rem; padding: 3px; border-radius: 2rem;
    background: var(--color-walnut); border: 1px solid var(--control-line); flex: none;
  }
  .tlevo-include span::before {
    content: ""; display: block; height: 100%; aspect-ratio: 1; border-radius: 50%; background: var(--color-oat);
  }
  .tlevo-include input:focus-visible + span { outline: 2px solid var(--color-honey); outline-offset: 4px; }
  .tlevo-include input:checked + span { background: var(--color-brass); border-color: var(--color-brass); }
  .tlevo-include input:checked + span::before { transform: translateX(1.25rem); background: var(--color-espresso); }
  .tlevo-booking-food ul { padding: 0; margin: .875rem 0 0; list-style: none; }
  .tlevo-booking-food li, .tlevo-booking-food li > div {
    display: flex; align-items: center; flex-wrap: wrap; justify-content: space-between;
    font-size: .9375rem; gap: .75rem 1.25rem;
  }
  .tlevo-booking-food li { border-top: 1px solid var(--color-line); padding-block: .875rem; }
  .tlevo-booking-food li > span { flex: 1 1 12rem; font-weight: 550; }
  .tlevo-booking-food li > div > .measure { color: var(--color-honey); min-width: 7ch; text-align: right; }
  .tlevo-review {
    display: flex; align-items: center; justify-content: space-between; gap: 1.5rem;
    padding: clamp(1.25rem, 3cqw, 2.75rem);
    background: radial-gradient(ellipse 65% 170% at 95% 0%, #4a32204f, transparent), var(--color-roast);
  }
  .tlevo-review h3 { font-size: clamp(1.75rem, 2.7cqw, 2.25rem); }
  .tlevo-recap { display: grid; gap: .25rem; color: var(--color-oat); font-size: .9375rem; }
  .tlevo-recap strong { color: var(--color-honey); }
  .tlevo-submit {
    display: grid; justify-items: end; flex: 0 1 20rem; gap: .875rem; min-width: 0;
  }
  .tlevo-submit .button { min-width: min(100%,15rem); }
  .tlevo-submit [role=alert] { color: var(--color-clay); font-size: .9375rem; text-align: right; }
  .tlevo-submit [role=alert]:empty { display: none; }
  @media (prefers-reduced-motion: no-preference) {
    .tlevo-include span, .tlevo-include span::before {
      transition: transform .28s var(--ease-settle), background-color .2s;
    }
  }
  @media (forced-colors: active) {
    .tlevo-include input { position: static; opacity: 1; width: 1.5rem; height: 1.5rem; }
    .tlevo-include span { display: none; }
  }
  @container booking (max-width: 54rem) {
    .tlevo-booking form > h2, .tlevo-booking-details, .tlevo-review { max-width: 39rem; margin-inline: auto; }
    .tlevo-booking-details { grid-template-columns: minmax(0, 1fr); gap: 1.375rem; }
    .tlevo-review { flex-direction: column; align-items: stretch; }
    .tlevo-submit { flex: auto; justify-items: stretch; }
    .tlevo-submit [role=alert] { text-align: left; }
  }
  @container booking (max-width: 32rem) {
    .tlevo-booking-food li > div { width: 100%; }
    .tlevo-booking-food legend, .tlevo-review h3 { font-size: 1.75rem; }
    .tlevo-recap { font-size: .875rem; }
  }
  @container booking (max-width: 22rem) {
    .tlevo-guest .field { padding-inline: .75rem; }
    .tlevo-guest input::placeholder { font-size: .8125rem; }
  }
`;
