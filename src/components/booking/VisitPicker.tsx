"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { FloorPlan } from "@/components/booking/FloorPlan";
import {
  DINING_TABLES, MAX_GUESTS, SERVICE, getAvailability, getAvailableSlots, getAvailableTables,
  getBistroClock, isServiceTime, isVisitDate, type Reservation,
} from "@/data/hall";
import { formatCount, formatVisitDate, LOCALE_TAGS } from "@/i18n/dictionaries";
import { useLocale } from "@/providers/LocaleProvider";
import type { BookingDraft, VisitDate } from "@/types/bistro";

export type VisitSelection = Pick<BookingDraft, "date" | "time" | "guests" | "zone" | "tableId">;
export const initialVisit: VisitSelection = {
  date: null, time: null, guests: 2, zone: "all", tableId: null,
};

export type VisitDay =
  | { date: VisitDate; status: "loading" | "error" }
  | { date: VisitDate; status: "ready"; reservations: readonly Reservation[] };

export interface VisitPickerProps {
  readonly value: VisitSelection;
  readonly day: VisitDay | null;
  readonly preparationMinutes?: number;
  readonly disabled?: boolean;
  readonly onChangeAction: (value: VisitSelection) => void;
  readonly refreshAction?: () => void;
}

// A late response for another day must never enable a table on the current day.
export function resolveVisit(value: VisitSelection, day: VisitDay | null, preparationMinutes: number, now: Date) {
  const { date, time, guests, zone, tableId } = value;
  const matching = day?.date === date ? day : null;
  const ready = matching?.status === "ready";
  const options = { guests, zone, preparationMinutes, now };
  const slots = date && ready ? getAvailableSlots(date, matching.reservations, options) : [];
  const availability = slots.find((slot) => slot.time === time) ?? null;
  const validTable = availability && getAvailableTables(availability, guests, zone).some((table) => table.id === tableId)
    ? tableId : null;
  return { slots, availability, validTable, ready, failed: matching?.status === "error" };
}

const midnight = (date: VisitDate) => new Date(date + "T00:00:00Z");
const iso = (date: Date) => date.toISOString().slice(0, 10) as VisitDate;
const weekday = (date: VisitDate) => (midnight(date).getUTCDay() + 6) % 7;
const firstDay = (date: VisitDate) => (date.slice(0, 7) + "-01") as VisitDate;

function daysAfter(date: VisitDate, delta: number) {
  const point = midnight(date);
  point.setUTCDate(point.getUTCDate() + delta);
  return iso(point);
}

function monthAfter(date: VisitDate, delta: number) {
  const point = midnight(date);
  const day = point.getUTCDate();
  point.setUTCMonth(point.getUTCMonth() + delta + 1, 0);
  point.setUTCDate(Math.min(day, point.getUTCDate()));
  return iso(point);
}

function Glyph({ icon }: { icon: "previous" | "next" | "plus" | "minus" | "calendar" | "close" }) {
  const paths = {
    previous: "m15 5-7 7 7 7", next: "m9 5 7 7-7 7", plus: "M5 12h14M12 5v14", minus: "M5 12h14",
    calendar: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10h18M8 3v4m8-4v4m-8 8 3 3 5-5",
    close: "M6 6l12 12M18 6 6 18",
  };
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[icon]} />
    </svg>
  );
}

function VisitCalendar({ date, today, disabled, pickAction }: {
  date: VisitDate; today: VisitDate; disabled: boolean; pickAction: (date: VisitDate) => void;
}) {
  const { locale, t } = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const cursorButton = useRef<HTMLButtonElement>(null);
  const [cursor, setCursor] = useState(date);
  const title = useId(), monthStart = firstDay(cursor);
  const tag = LOCALE_TAGS[locale];
  const month = new Intl.DateTimeFormat(tag, { month: "long", year: "numeric", timeZone: "UTC" });
  const shortDay = new Intl.DateTimeFormat(tag, { weekday: "short", timeZone: "UTC" });
  const length = midnight(monthStart);
  length.setUTCMonth(length.getUTCMonth() + 1, 0);
  const size = length.getUTCDate();
  const offset = weekday(monthStart);
  const tomorrow = daysAfter(today, 1);

  function focusDate(next: VisitDate) {
    if (!isVisitDate(next)) return;
    setCursor(next < today ? today : next);
    requestAnimationFrame(() => {
      if (dialog.current?.open) cursorButton.current?.focus({ preventScroll: true });
    });
  }

  function pick(next: VisitDate) {
    if (disabled || next < today) return;
    dialog.current?.close();
    pickAction(next);
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const movement: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7,
      Home: -weekday(cursor), End: 6 - weekday(cursor),
    };
    if (event.key === "PageUp" || event.key === "PageDown") {
      const amount = event.shiftKey ? 12 : 1;
      focusDate(monthAfter(cursor, event.key === "PageUp" ? -amount : amount));
    } else if (Object.hasOwn(movement, event.key)) {
      focusDate(daysAfter(cursor, movement[event.key]!));
    } else return;
    event.preventDefault();
  }

  return (
    <div className="tlevo-dates">
      <div className="tlevo-visit-line">
        <span>{t.booking.date}</span>
        <div className="tlevo-quick">
          <button type="button" disabled={disabled} aria-pressed={date === today} onClick={() => pick(today)}>
            {t.booking.today}
          </button>
          <button type="button" disabled={disabled} aria-pressed={date === tomorrow} onClick={() => pick(tomorrow)}>
            {t.booking.tomorrow}
          </button>
        </div>
      </div>
      <button type="button" className="tlevo-date-trigger" aria-haspopup="dialog" disabled={disabled}
        aria-label={`${t.booking.chooseDate} · ${formatVisitDate(locale, date)}`}
        onClick={() => {
          dialog.current?.showModal();
          focusDate(date);
        }}>
        <time dateTime={date}>{formatVisitDate(locale, date)}</time><Glyph icon="calendar" />
      </button>
      <dialog ref={dialog} className="tlevo-calendar surface" aria-labelledby={title}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const { top, bottom, left, right } = event.currentTarget.getBoundingClientRect();
          if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
            event.currentTarget.close();
          }
        }}>
        <div className="tlevo-visit-line">
          <strong id={title}>{t.booking.chooseDate}</strong>
          <button type="button" aria-label={t.common.close} onClick={() => dialog.current?.close()}>
            <Glyph icon="close" />
          </button>
        </div>
        <div className="tlevo-visit-line tlevo-current-month">
          <button type="button" aria-label={t.booking.previousMonth} disabled={monthStart <= firstDay(today)}
            onClick={() => focusDate(monthAfter(cursor, -1))}><Glyph icon="previous" /></button>
          <span aria-live="polite">{month.format(midnight(monthStart))}</span>
          <button type="button" aria-label={t.booking.nextMonth} disabled={monthStart === "9999-12-01"}
            onClick={() => focusDate(monthAfter(cursor, 1))}><Glyph icon="next" /></button>
        </div>
        <div className="tlevo-days" onKeyDown={navigate}>
          {Array.from({ length: 7 }, (_, index) => (
            <span key={index} aria-hidden="true">{shortDay.format(new Date(Date.UTC(2024, 0, 1 + index)))}</span>
          ))}
          {Array.from({ length: size }, (_, index) => {
            const day = daysAfter(monthStart, index);
            return (
              <button type="button" key={day} className="measure" disabled={day < today || disabled}
                aria-pressed={date === day} aria-current={today === day ? "date" : undefined}
                aria-label={formatVisitDate(locale, day)} onClick={() => pick(day)}
                style={index === 0 ? { gridColumnStart: offset + 1 } : undefined}
                ref={cursor === day ? cursorButton : undefined} tabIndex={cursor === day ? 0 : -1}>
                {index + 1}
              </button>
            );
          })}
        </div>
      </dialog>
    </div>
  );
}

export function VisitPicker({
  value, day, preparationMinutes = 0, disabled = false, onChangeAction, refreshAction,
}: VisitPickerProps) {
  const { locale, t } = useLocale();
  const [now, setNow] = useState<Date | null>(null);
  const [notice, setNotice] = useState<"changed" | "tooLate" | "tableTaken" | null>(null);
  const { date, guests, time, zone, tableId } = value;

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 15_000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  const today = now && getBistroClock(now).date;
  const result = now && resolveVisit(value, day, preparationMinutes, now);
  const slot = result?.availability ?? null;
  const loading = !result || (!result.ready && !result.failed);

  useEffect(() => {
    if (!now || !today || disabled) return;
    if (!date || !isVisitDate(date) || date < today) {
      const sameDay = getAvailableSlots(today, [], { now, preparationMinutes }).length > 0;
      if (date) setNotice("changed");
      onChangeAction({ ...value, date: sameDay ? today : daysAfter(today, 1), time: null, tableId: null });
      return;
    }
    if (!result?.ready) return;
    // Never substitute a different table or arrival time on a refresh.
    if ((time && !slot) || (tableId && !result.validTable)) {
      const tooLate = time && date === today && getAvailableSlots(date, [], { now })
        .some((entry) => entry.time === time) &&
        !getAvailableSlots(date, [], { now, preparationMinutes }).some((entry) => entry.time === time);
      const taken = tableId && isServiceTime(time) && day?.status === "ready" &&
        getAvailability({ date, time }, day.reservations).reservedTableIds.includes(tableId);
      setNotice(tooLate ? "tooLate" : taken ? "tableTaken" : "changed");
      onChangeAction({ ...value, time: slot?.time ?? null, tableId: null });
    }
  }, [now, today, date, day, disabled, result, slot, time, tableId, value, preparationMinutes, onChangeAction]);

  function change(patch: Partial<VisitSelection>) {
    if (disabled) return;
    const next = { ...value, ...patch };
    if (!Number.isInteger(next.guests) || next.guests < 1 || next.guests > MAX_GUESTS) return;
    if (next.zone !== "all" && !DINING_TABLES.some((entry) => entry.zone === next.zone && entry.capacity >= next.guests)) {
      next.zone = "all";
    }
    const instant = new Date();
    if (!next.date || next.date < getBistroClock(instant).date) { setNow(instant); return; }
    const fresh = resolveVisit(next, day, preparationMinutes, instant);
    const activeTime = fresh.availability?.time ?? null;
    const lost = (next.tableId && !fresh.validTable) || (next.time && !activeTime);
    setNotice(lost ? "changed" : null);
    setNow(instant);
    onChangeAction({ ...next, time: activeTime, tableId: fresh.validTable });
  }

  const candidates = date && now && result?.ready
    ? getAvailableSlots(date, [], { guests, zone, preparationMinutes, now }) : [];
  const allowed = new Set(result?.slots.map((entry) => entry.time));
  const feedback = notice === "changed" ? t.booking.changed : notice ? t.errors[notice] : "";

  return (
    <div className="tlevo-visit">
      <style href="tlevo-visit" precedence="components">{styles}</style>
      <div className="tlevo-visit-columns">
        <div className="tlevo-visit-inputs">
          {date && today && isVisitDate(date) ? (
            <VisitCalendar date={date} today={today} disabled={disabled}
              pickAction={(next) => { if (next !== date) change({ date: next, time: null, tableId: null }); }} />
          ) : <div className="tlevo-date-loading" role="status">{t.booking.chooseDate}</div>}
          <div className="tlevo-visit-line tlevo-party">
            <span>{t.booking.guests}</span>
            <div className="tlevo-party-control" role="group" aria-label={t.booking.guests}>
              <button type="button" aria-label={t.booking.fewerGuests} disabled={disabled || guests <= 1 || !date}
                onClick={() => change({ guests: guests - 1 })}><Glyph icon="minus" /></button>
              <span className="measure" aria-live="polite">{guests}</span>
              <button type="button" aria-label={t.booking.moreGuests} disabled={disabled || guests >= MAX_GUESTS || !date}
                onClick={() => change({ guests: guests + 1 })}><Glyph icon="plus" /></button>
            </div>
          </div>
          <div className="tlevo-slot-heading tlevo-visit-line">
            <span>{t.booking.chooseTime}</span>
            <span className="measure">{SERVICE.opens}–{SERVICE.closes}</span>
          </div>
          <div className="tlevo-slot-list" role="group" aria-label={t.booking.time} aria-busy={loading}>
            {candidates.map(({ time: candidate }) => (
              <button className="measure" type="button" key={candidate} disabled={disabled || !allowed.has(candidate)}
                aria-pressed={slot?.time === candidate}
                onClick={() => { if (candidate !== time) change({ time: candidate, tableId: null }); }}>
                <time dateTime={candidate}>{candidate}</time>
              </button>
            ))}
          </div>
          <div className="tlevo-visit-notice" aria-live="polite">
            {loading ? t.hall.checking : result?.failed ? t.hall.unavailable
              : !allowed.size ? t.booking.noSlots
              : slot ? `${formatCount(locale, "guests", guests)} · ${slot.time} · ${SERVICE.visitMinutes} ${t.units.minutes}` : null}
            {result?.ready && feedback && <p>{feedback}</p>}
          </div>
        </div>
        <FloorPlan availability={slot} selected={result?.validTable ?? null} guests={guests}
          zone={zone} loading={loading} failed={result?.failed ?? false} disabled={disabled}
          onZoneAction={(area) => { if (area !== zone) change({ zone: area }); }}
          onSelectAction={(id) => change({ tableId: id })}
          refreshAction={refreshAction && (() => { setNotice(null); refreshAction(); })} />
      </div>
    </div>
  );
}

const styles = `
  .tlevo-visit { min-width: 0; container: visit / inline-size; }
  .tlevo-visit-columns {
    display: grid; grid-template-columns: minmax(0, .86fr) minmax(0, 1.14fr);
    align-items: start; gap: clamp(2rem, 6cqw, 6rem);
  }
  .tlevo-visit-inputs { min-width: 0; font-size: .9375rem; }
  .tlevo-visit-line, .tlevo-date-trigger, .tlevo-party-control, .tlevo-quick {
    display: flex; align-items: center; justify-content: space-between; gap: .625rem;
  }
  .tlevo-visit-line > span:first-child { font-weight: 550; }
  .tlevo-quick { gap: 1rem; }
  .tlevo-quick button {
    position: relative; min-height: 2.875rem;
    color: var(--color-oat); font-size: .875rem; line-height: 1.35;
  }
  .tlevo-quick button[aria-pressed=true] { color: var(--color-honey); }
  .tlevo-quick button[aria-pressed=true]::after {
    content: ""; position: absolute; inset: auto 0 .4rem; height: 1px; background: currentColor;
  }
  .tlevo-date-trigger {
    width: 100%; padding: .75rem 1.125rem; margin-top: .375rem;
    min-height: 3.625rem; font: 500 clamp(1.5rem, 2.5cqw, 2rem)/1.15 var(--font-display);
    background: var(--color-roast); border: 1px solid var(--color-line); border-radius: .75rem;
    text-align: start;
  }
  .tlevo-date-trigger svg { flex: none; color: var(--color-honey); }
  .tlevo-date-loading { display: flex; align-items: center; color: var(--color-oat); min-height: 7rem; }
  .tlevo-party { padding-block: 1.375rem; border-bottom: 1px solid var(--color-line); }
  .tlevo-party-control {
    border-radius: 999px; border: 1px solid var(--control-line); gap: 0;
    font-size: 1rem; text-align: center;
  }
  .tlevo-party-control span { min-width: 2.375rem; }
  .tlevo-party-control button, .tlevo-calendar .tlevo-visit-line button {
    display: grid; place-items: center; flex: none; width: 2.875rem; height: 2.875rem; border-radius: 50%;
  }
  .tlevo-visit-inputs button:disabled { color: #958676; }
  .tlevo-party-control button:disabled, .tlevo-calendar .tlevo-visit-line button:disabled { opacity: .52; }
  .tlevo-slot-heading { margin-block: 1.375rem .9375rem; }
  .tlevo-slot-heading .measure { color: var(--color-oat); font-size: .875rem; }
  .tlevo-slot-list {
    display: grid; grid-template-columns: repeat(auto-fit,minmax(4.45rem,1fr)); gap: .5rem;
  }
  .tlevo-slot-list button {
    min-height: 2.875rem; border: 1px solid var(--color-line); border-radius: .6rem; font-size: .9375rem;
    background: var(--color-roast);
  }
  .tlevo-slot-list button:disabled { text-decoration: line-through; background: transparent; }
  .tlevo-visit-inputs :is(.tlevo-slot-list,.tlevo-days) button[aria-pressed=true] {
    border-color: var(--color-brass); background: var(--color-honey); color: var(--color-espresso); font-weight: 600;
  }
  .tlevo-visit-notice {
    min-height: 1.5rem; margin-top: 1rem; font-size: .875rem; color: var(--color-oat); text-wrap: pretty;
  }
  .tlevo-visit-notice p { margin-top: .5rem; color: var(--color-honey); }
  .tlevo-calendar {
    color: var(--color-cream); padding: clamp(.875rem, 3vw, 1.75rem);
    width: min(27rem, 100% - 1.5rem); max-width: none; margin: auto;
    max-height: calc(100dvh - 1.5rem); overflow-y: auto; overscroll-behavior: contain;
    box-shadow: 0 2rem 6rem #0009;
  }
  .tlevo-calendar::backdrop { background: #0c0907b8; backdrop-filter: blur(6px); }
  html:has(.tlevo-calendar[open]) { overflow: hidden; }
  .tlevo-calendar strong { font-weight: 500; color: var(--color-oat); }
  .tlevo-current-month {
    font: 500 clamp(1.375rem, 5vw, 1.875rem)/1.15 var(--font-display);
    text-align: center; margin-block: .5rem .875rem;
  }
  .tlevo-current-month span::first-letter { text-transform: uppercase; }
  .tlevo-days { display: grid; grid-template-columns: repeat(7,minmax(0,1fr)); gap: .25rem .125rem; }
  .tlevo-days > span {
    text-align: center; color: var(--color-oat); font-size: .8125rem; font-weight: 600; padding-bottom: .375rem;
  }
  .tlevo-days button {
    justify-self: center; width: 100%; max-width: 2.875rem; min-height: 2.75rem;
    font-size: .9375rem; border-radius: .75rem; border: 1px solid transparent;
  }
  .tlevo-days button[aria-current=date] { color: var(--color-honey); border-color: var(--color-brass); }
  @media (hover:hover) {
    .tlevo-visit-inputs button:enabled:not([aria-pressed=true]):hover { color: var(--color-honey); }
    .tlevo-visit-inputs :is(.tlevo-slot-list,.tlevo-days,.tlevo-party-control,.tlevo-calendar) button:enabled:not([aria-pressed=true]):hover {
      background: var(--color-walnut);
    }
    .tlevo-date-trigger:enabled:hover, .tlevo-slot-list button:enabled:hover { border-color: var(--color-brass); }
  }
  @media (prefers-reduced-motion: no-preference) {
    .tlevo-visit-inputs button { transition: transform .22s var(--ease-settle), color .18s, background-color .18s, border-color .18s; }
    .tlevo-visit-inputs button:enabled:active { transform: scale(.96); }
    .tlevo-calendar[open] { animation: tlevo-enter .28s var(--ease-settle); }
  }
  @container visit (max-width: 54rem) {
    .tlevo-visit-columns { grid-template-columns: minmax(0,1fr); gap: 1.625rem; max-width: 39rem; margin: auto; }
    .tlevo-visit-notice:empty { display: none; }
    .tlevo-slot-list { grid-template-columns: repeat(6,minmax(0,1fr)); }
  }
  @container visit (max-width: 28rem) {
    .tlevo-slot-list { grid-template-columns: repeat(4,minmax(0,1fr)); gap: .375rem; }
    .tlevo-slot-list button { font-size: .875rem; }
    .tlevo-party { padding-block: 1rem; }
    .tlevo-party-control span { min-width: 1.625rem; }
    .tlevo-visit-inputs { font-size: .875rem; }
  }
  @container visit (max-width: 19rem) {
    .tlevo-quick { gap: .625rem; }
    .tlevo-slot-list { grid-template-columns: repeat(3,minmax(0,1fr)); }
  }
`;
