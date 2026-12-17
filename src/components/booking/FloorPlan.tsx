"use client";

import { useId } from "react";
import { DINING_TABLES, TABLES, ZONES, getAvailableTables, getTableStatus } from "@/data/hall";
import { formatCount } from "@/i18n/dictionaries";
import { useLocale } from "@/providers/LocaleProvider";
import type { Availability, DiningTable, TableId, TableStatus, ZoneId } from "@/types/bistro";

type Area = ZoneId | "all";
type State = TableStatus | "pending" | "small";
export interface FloorPlanProps {
  readonly availability: Availability | null;
  readonly guests: number;
  readonly zone: Area;
  readonly selected: TableId | null;
  readonly loading?: boolean;
  readonly failed?: boolean;
  readonly disabled?: boolean;
  readonly onZoneAction: (area: Area) => void;
  readonly onSelectAction: (table: TableId | null) => void;
  readonly refreshAction?: (() => void) | undefined;
}

const areas: readonly Area[] = ["all", ...ZONES];
const statuses: readonly TableStatus[] = ["available", "reserved", "selected"];

function Chair({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`} stroke="currentColor" strokeWidth="1.25">
      <rect x="-14" y="-7" width="28" height="17" rx="5" fill="#211912" />
      <path d="M-14 2Q-14-10-9-10H9Q14-10 14 2" fill="none" strokeWidth="2.8" />
      <path d="M-9 4H9" opacity=".46" />
    </g>
  );
}

function Furniture({ table, state }: { table: DiningTable; state: State }) {
  const wood = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const long = table.shape === "rectangle", round = table.shape === "round";
  const offsets = long ? [-35, 0, 35] : [0];
  return (
    <svg viewBox={long ? "0 -10 128 136" : "0 0 128 116"} width="128" height={long ? 136 : 116}
      className="tlevo-furniture" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={wood} x1="0" y1="0" x2=".86" y2="1">
          <stop stopColor="currentColor" stopOpacity={state === "selected" ? "1" : ".28"} />
          <stop offset="1" stopColor="currentColor" stopOpacity={state === "selected" ? ".75" : ".07"} />
        </linearGradient>
      </defs>
      {offsets.map((offset) => (
        <g key={offset}>
          <Chair x={20} y={58 + offset} angle={-90} />
          <Chair x={108} y={58 + offset} angle={90} />
        </g>
      ))}
      {table.capacity === 4 && (
        <>
          <Chair x={64} y={12} angle={0} />
          <Chair x={64} y={104} angle={180} />
        </>
      )}
      <rect x="31" y={long ? 4 : 25} width="66" height={long ? 108 : 66} rx={round ? 33 : 10} fill="#221b15" />
      <rect x="31" y={long ? 4 : 25} width="66" height={long ? 108 : 66} rx={round ? 33 : 10}
        fill={`url(#${wood})`} stroke="currentColor" strokeWidth="1.75"
        strokeDasharray={state === "small" || state === "pending" ? "4 4" : undefined} />
      <rect x="35" y={long ? 8 : 29} width="58" height={long ? 100 : 58} rx={round ? 29 : 7}
        stroke="currentColor" opacity=".35" />
      <text x="64" y="59" textAnchor="middle" dominantBaseline="central" className="measure"
        fontSize="23" fill={state === "selected" ? "#21180e" : "currentColor"}>{table.id}</text>
      {(state === "selected" || state === "reserved" || state === "small") && (
        <g transform={long ? "translate(88 12)" : "translate(90 32)"}>
          <circle r="13" fill={state === "selected" ? "#e6bd88" : "#302720"} stroke="currentColor" />
          <g stroke={state === "selected" ? "#21180e" : "currentColor"} strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round">
            {state === "reserved" ? (
              <><rect x="-5" y="-1" width="10" height="8" rx="1.5" /><path d="M-3-1v-3a3 3 0 1 1 6 0v3" /></>
            ) : <path d={state === "selected" ? "M-6 0l4 4 8-9" : "M-5 0H5"} />}
          </g>
        </g>
      )}
    </svg>
  );
}

function Feature({ id }: { id: ZoneId }) {
  return (
    <svg viewBox="0 0 126 24" aria-hidden="true" fill="none" stroke="currentColor"
      strokeWidth="1.2" strokeLinecap="round" className="tlevo-feature">
      {id === "window" && <path d="M5 5h116v8H5zM5 9h116M34 5v8M63 5v8M92 5v8M2 16h122" />}
      {id === "hearth" && (
        <>
          <path d="M13 14V5h100v9M13 14h37m26 0h37M6 4h114" />
          <path d="M62 22c-9-4-7-10-4-13 0 3 2 4 3 4 3-3 4-6 3-11 10 9 8 17 2 20 1-3 0-6-1-7-1 3-4 4-3 7Z"
            fill="currentColor" stroke="none" />
        </>
      )}
      {id === "alcove" && <path d="M8 21V10q0-6 6-6h98q6 0 6 6v11m-105 0v-9q0-3 3-3h94q3 0 3 3v9M38 4v5m25-5v5m25-5v5" />}
    </svg>
  );
}

function Planter() {
  return (
    <svg className="tlevo-planter" width="52" height="52" viewBox="-26 -26 52 52" aria-hidden="true">
      <circle r="15" fill="#191610" stroke="#67513a" strokeWidth="1.5" />
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 137}) scale(${1 - i * 0.048})`}>
          <path d="M0 3Q-12-7 2-23Q11-10 0 3" fill={i % 2 ? "#747345" : "#485236"} stroke="#2b3327" />
          <path d="M0 1 2-19" stroke="#9e9e68" strokeWidth=".7" />
        </g>
      ))}
    </svg>
  );
}


const styles = `
  .tlevo-floor { min-width: 0; container: dining / inline-size; }
  .tlevo-floor-top, .tlevo-areas, .tlevo-plan-key, .tlevo-plan-key li, .tlevo-table-name,
  .tlevo-plan-summary { display: flex; align-items: center; }
  .tlevo-floor-top { justify-content: space-between; flex-wrap: wrap; gap: .5rem 1rem; min-height: 2.875rem; }
  .tlevo-floor h3 { font: 500 clamp(1.875rem, 3vw, 2.625rem)/1.1 var(--font-display); letter-spacing: -.035em; }
  .tlevo-floor-count { color: var(--color-oat); font-size: .875rem; margin-left: auto; }
  .tlevo-floor-refresh {
    display: grid; place-items: center; width: 2.75rem; height: 2.75rem;
    color: var(--color-honey); border-radius: 50%; border: 1px solid var(--color-line);
  }
  .tlevo-areas {
    margin-block: 1rem 1.25rem; gap: clamp(1rem, 3.6cqw, 2rem); border-bottom: 1px solid var(--color-line);
  }
  .tlevo-areas button {
    min-height: 2.875rem; padding: .5rem 0; color: var(--color-oat);
    position: relative; font-size: .9375rem; line-height: 1.3; font-weight: 550;
  }
  .tlevo-areas button::after {
    content: ""; position: absolute; inset: auto 0 -1px; height: 2px;
    background: var(--color-honey); transform: scaleX(0);
  }
  .tlevo-areas button[aria-pressed=true] { color: var(--color-honey); }
  .tlevo-areas button[aria-pressed=true]::after { transform: scaleX(1); }
  .tlevo-areas button:disabled, .tlevo-floor-refresh:disabled { opacity: .5; }
  .tlevo-room {
    display: grid; position: relative; isolation: isolate;
    grid-template-columns: repeat(3,minmax(0,1fr)); padding: .625rem clamp(.375rem, 2cqw, 1rem) 1rem;
    background:
      radial-gradient(ellipse 26% 53% at 17% 0%, #d4e5e221, transparent),
      radial-gradient(ellipse 28% 62% at 50% 2%, #db772232, transparent),
      repeating-linear-gradient(90deg,#fff1d105 0 1px,transparent 1px 1.125rem), #201a16;
    border: 1px solid #876b4e87; border-radius: .875rem;
    box-shadow: inset 0 0 0 4px #19140fc9, inset 0 0 0 5px #8f715149, inset 0 0 2rem #090604a6;
  }
  .tlevo-room::after {
    content: ""; position: absolute; bottom: -1px; left: 25%; width: 14%; height: 6px;
    background: var(--color-espresso); border-inline: 1px solid #876b4e;
  }
  .tlevo-wing {
    min-width: 0; position: relative; display: grid; justify-items: center;
    grid-template-rows: auto 1fr 1fr; grid-template-columns: minmax(0,1fr);
    gap: .625rem; padding: 0 .125rem .5rem;
  }
  .tlevo-wing[data-zone=alcove]::before {
    content: ""; position: absolute; z-index: -1;
    inset: 3.25rem 4% .125rem; border: 2px solid #725c436e; border-left: 0;
    border-radius: 0 60% 60% 0 / 0 34% 34% 0;
    background: radial-gradient(ellipse 62% 46%, #ac724722, transparent);
  }
  .tlevo-feature { width: 72%; max-width: 8.125rem; height: 1.625rem; margin: auto; color: var(--color-brass); }
  [data-zone=window] .tlevo-feature { color: #c2cec7; }
  [data-zone=hearth] .tlevo-feature { color: #ffba6d; filter: drop-shadow(0 0 .45rem #f7863c99); }
  .tlevo-wing-title {
    text-align: center; font-size: .8125rem; color: var(--color-oat); line-height: 1.3;
    display: grid; align-content: start; gap: .35rem; width: 100%;
  }
  .tlevo-table {
    position: relative; display: flex; flex-direction: column; align-items: center; align-self: center;
    justify-content: center; min-width: 0; width: 100%; max-width: 10rem;
    padding-block: .25rem; border-radius: .875rem; color: var(--color-honey);
    font-size: .9375rem; line-height: 1.25;
  }
  [data-zone=alcove] .tlevo-table { grid-row: 2 / span 2; }
  .tlevo-furniture {
    width: min(100%, 18cqw); min-width: min(100%, 5.25rem); max-width: 7.5rem; height: auto;
    filter: drop-shadow(0 4px 5px #0b060372); overflow: visible;
  }
  .tlevo-table-name {
    justify-content: center; flex-wrap: wrap; gap: .25rem .5rem; margin-top: .375rem;
    color: var(--color-cream); font-weight: 550;
  }
  .tlevo-table-name small { font-size: .8125rem; font-weight: 400; color: var(--color-oat); }
  .tlevo-table[data-state=reserved] { color: #ad9987; }
  .tlevo-table:is([data-state=small],[data-state=pending]) { color: #a39482; }
  .tlevo-table[data-state=selected] .tlevo-furniture { filter: drop-shadow(0 0 .8rem #d3964952); }
  .tlevo-table[data-state=selected] .tlevo-table-name { color: var(--color-honey); }
  .tlevo-wing[data-muted=true] .tlevo-table { opacity: .74; }
  .tlevo-planter { position: absolute; width: 23%; height: auto; right: 10%; top: 17%; pointer-events: none; }
  .tlevo-planter:last-child { top: auto; bottom: 4%; right: 15%; transform: rotate(49deg); }
  .tlevo-plan-key {
    list-style: none; padding: 0; margin: 1.125rem 0 .875rem; gap: .625rem 1.375rem; flex-wrap: wrap;
    font-size: .8125rem; line-height: 1.3; color: var(--color-oat);
  }
  .tlevo-plan-key li { gap: .4rem; }
  .tlevo-plan-key i { display: grid; place-items: center; width: 1rem; height: 1rem; color: #c6b19d; }
  .tlevo-plan-key [data-state=available] { border: 1px solid var(--color-honey); border-radius: 50%; }
  .tlevo-plan-key [data-state=selected] { background: var(--color-honey); color: var(--color-espresso); border-radius: 50%; }
  .tlevo-plan-summary {
    flex-wrap: wrap; justify-content: space-between; gap: .4rem .875rem;
    color: var(--color-oat); min-height: 2.75rem; font-size: .9375rem; line-height: 1.5;
  }
  .tlevo-plan-summary strong { color: var(--color-honey); font-weight: 600; }
  @media (hover:hover) {
    .tlevo-areas button:enabled:hover, .tlevo-floor-refresh:enabled:hover { color: var(--color-cream); }
    .tlevo-table:enabled:hover .tlevo-furniture { filter: drop-shadow(0 0 .6rem #f5b85d50); }
  }
  @media (prefers-reduced-motion: no-preference) {
    .tlevo-furniture, .tlevo-areas button::after { transition: transform .28s var(--ease-settle), filter .25s; }
    .tlevo-table:enabled:is(:hover,:focus-visible) .tlevo-furniture { transform: translateY(-3px); }
    .tlevo-table:enabled:active .tlevo-furniture { transform: scale(.965); }
    .tlevo-table { transition: color .22s, opacity .22s; }
  }
  @container dining (max-width: 31rem) {
    .tlevo-floor h3 { font-size: 1.875rem; }
    .tlevo-floor-count { order: 3; width: 100%; font-size: .8125rem; }
    .tlevo-areas { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: .25rem; margin-block: .75rem 1rem; }
    .tlevo-areas button { font-size: .8125rem; text-wrap: balance; }
    .tlevo-room { padding-top: .375rem; }
    .tlevo-wing { gap: .25rem; }
    .tlevo-wing-title { font-size: .75rem; min-height: 3.25rem; gap: .125rem; }
    .tlevo-table-name { flex-direction: column; font-size: .8125rem; gap: .125rem; }
    .tlevo-table-name small { font-size: .75rem; }
    .tlevo-plan-key { gap: .625rem .875rem; font-size: .75rem; }
    .tlevo-plan-summary { font-size: .875rem; }
    .tlevo-planter { top: 23%; }
  }
  @container dining (max-width: 21rem) {
    .tlevo-areas { grid-template-columns: repeat(2,minmax(0,1fr)); }
    .tlevo-table-name { font-size: .75rem; }
    .tlevo-wing-title { min-height: 3.75rem; }
    .tlevo-floor h3 { font-size: 1.625rem; }
  }
`;

function KeyMark({ state }: { state: Exclude<State, "pending"> }) {
  return (
    <i data-state={state} aria-hidden="true">
      {state !== "available" && (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
          strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          {state === "reserved" ? (
            <><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5 7V5a3 3 0 1 1 6 0v2" /></>
          ) : <path d={state === "small" ? "M3 8h10" : "M4 8l3 3 5-6"} />}
        </svg>
      )}
    </i>
  );
}

export function FloorPlan({
  availability, guests, zone, selected, loading = false, failed = false, disabled = false,
  onZoneAction, onSelectAction, refreshAction,
}: FloorPlanProps) {
  const { t, locale } = useLocale();
  const heading = useId(), summary = useId();
  const current = loading || failed ? null : availability;
  const choices = current ? getAvailableTables(current, guests, zone) : [];
  const chosen = selected && choices.some((table) => table.id === selected) ? TABLES[selected] : null;
  const pending = failed ? t.floor.loadError : loading ? t.hall.checking : t.floor.needSlot;

  function stateOf(table: DiningTable): State {
    if (!current) return "pending";
    const state = getTableStatus(table.id, current, chosen?.id ?? null);
    if (state === "reserved") return state;
    return table.capacity < guests ? "small" : state;
  }

  return (
    <section className="tlevo-floor" aria-labelledby={heading}>
      <style href="tlevo-floor" precedence="components">{styles}</style>
      <div className="tlevo-floor-top">
        <h3 id={heading}>{t.floor.title}</h3>
        {current && <span className="tlevo-floor-count">{formatCount(locale, "availableTables", choices.length)}</span>}
        {refreshAction && (
          <button className="tlevo-floor-refresh" type="button" title={t.floor.refresh} aria-label={t.floor.refresh}
            onClick={refreshAction} disabled={disabled || loading}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden="true"
              stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6">
              <path d="M20 10A8 8 0 1 0 19 17M20 4v6h-6" />
            </svg>
          </button>
        )}
      </div>
      <div className="tlevo-areas" role="group" aria-label={t.floor.zone}>
        {areas.map((area) => {
          const fits = area === "all" || DINING_TABLES.some((table) => table.zone === area && table.capacity >= guests);
          return (
            <button key={area} type="button" disabled={disabled || !fits} aria-pressed={zone === area}
              title={fits ? undefined : t.floor.tooSmall} onClick={() => onZoneAction(area)}>
              {area === "all" ? t.floor.all : t.zones[area]}
            </button>
          );
        })}
      </div>
      <div className="tlevo-room" role="group" aria-label={t.floor.label} aria-describedby={summary} aria-busy={loading}>
        {ZONES.map((area) => {
          const muted = zone !== "all" && zone !== area;
          return (
            <div key={area} className="tlevo-wing" data-zone={area} data-muted={muted}>
              <div className="tlevo-wing-title"><Feature id={area} />{t.zones[area]}</div>
              {area === "alcove" && <Planter />}
              {DINING_TABLES.filter((table) => table.zone === area).map((table) => {
                const state = stateOf(table);
                const status = state === "pending" ? pending : state === "small" ? t.floor.tooSmall : t.floor.status[state];
                const capacity = formatCount(locale, "seats", table.capacity);
                const label = [`${t.floor.table} ${table.id}`, t.tables[table.id], t.zones[area], capacity, status].join(" · ");
                return (
                  <button key={table.id} className="tlevo-table" data-state={state} type="button"
                    aria-label={label} title={label} aria-pressed={state === "selected"}
                    disabled={disabled || muted || !choices.some((entry) => entry.id === table.id)}
                    onClick={() => onSelectAction(state === "selected" ? null : table.id)}>
                    <Furniture table={table} state={state} />
                    <span className="tlevo-table-name">{t.tables[table.id]}<small>{capacity}</small></span>
                  </button>
                );
              })}
              {area === "alcove" && <Planter />}
            </div>
          );
        })}
      </div>
      <ul className="tlevo-plan-key">
        {statuses.map((state) => <li key={state}><KeyMark state={state} />{t.floor.status[state]}</li>)}
        {DINING_TABLES.some((table) => stateOf(table) === "small") && <li><KeyMark state="small" />{t.floor.tooSmall}</li>}
      </ul>
      <div className="tlevo-plan-summary" id={summary} role="status" aria-atomic="true">
        {!current ? pending : chosen ? (
          <>
            <strong>{t.floor.selected} <span className="measure">№{chosen.id}</span> · {t.tables[chosen.id]}</strong>
            <span>{t.zones[chosen.zone]} · {formatCount(locale, "seats", chosen.capacity)}</span>
          </>
        ) : choices.length ? (
          <span><time className="measure" dateTime={current.time}>{current.time}</time> · {formatCount(locale, "guests", guests)}</span>
        ) : t.floor.empty}
      </div>
    </section>
  );
}
