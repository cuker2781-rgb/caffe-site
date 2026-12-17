"use client";

import { useId, useRef } from "react";
import { formatPortion, formatPrice, LOCALE_TAGS } from "@/i18n/dictionaries";
import { useLocale } from "@/providers/LocaleProvider";
import type { Dish } from "@/types/bistro";

const styles = `
  .tlevo-dish {
    min-width: 0;
    padding-block: clamp(1.25rem, 2.5vw, 2.75rem);
    --dish-gap: clamp(1.125rem, 1.65vw, 1.75rem);
  }
  .tlevo-dish-top {
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: .625rem 1rem;
  }
  .tlevo-dish h3 {
    flex: 1 1 13rem;
    min-width: 0;
    font: 500 clamp(2.125rem, 3.8vw, 3.65rem)/1.04 var(--font-display);
    letter-spacing: -.03em;
    text-wrap: balance;
  }
  .tlevo-dish-price {
    color: var(--color-honey);
    font-size: clamp(1.125rem, 1.5vw, 1.375rem);
    white-space: nowrap;
  }
  .tlevo-dish-description {
    margin-top: 1rem;
    max-width: 51ch;
    color: var(--color-oat);
    font-size: clamp(1rem, 1.22vw, 1.125rem);
    line-height: 1.6;
  }
  .tlevo-nutrition {
    margin-block: var(--dish-gap);
    padding-block: 1rem;
    display: grid;
    grid-template-columns: .9fr 1.1fr 1fr;
    column-gap: .625rem;
    border-block: 1px solid var(--color-line);
  }
  .tlevo-nutrition > div {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: .375rem;
    min-inline-size: 0;
  }
  .tlevo-nutrition > div + div {
    padding-inline-start: clamp(.5rem, 1.3vw, 1.25rem);
    border-left: 1px solid var(--color-line);
  }
  .tlevo-nutrition dt {
    font: 500 .8125rem/1.35 var(--font-sans);
    color: var(--color-oat);
    letter-spacing: 0;
  }
  .tlevo-nutrition dd { font-size: clamp(.9375rem, 1.25vw, 1.125rem); }
  .tlevo-recipe {
    display: grid;
    grid-template-columns: minmax(5.5rem, 23%) minmax(0, 1fr);
    gap: .75rem 1rem;
    font-size: .9375rem;
    line-height: 1.55;
  }
  .tlevo-recipe dt { color: var(--color-oat); }
  .tlevo-recipe dt:last-of-type { color: var(--color-honey); }
  .tlevo-recipe dd { text-wrap: pretty; }
  .tlevo-dish-buy {
    display: flex;
    flex-wrap: wrap;
    gap: .75rem;
    align-items: center;
    margin-top: clamp(1.5rem, 2.3vw, 2.25rem);
  }
  .tlevo-dish-buy .button { flex: 1 1 11rem; padding-inline: 1rem; }
  .tlevo-stepper {
    display: inline-flex;
    align-items: center;
    flex: none;
    border: 1px solid var(--control-line);
    border-radius: 999px;
    font-size: .9375rem;
    overflow: visible;
  }
  .tlevo-stepper button {
    display: grid;
    place-items: center;
    width: 2.875rem;
    height: 2.875rem;
    border-radius: 50%;
    color: var(--color-cream);
  }
  .tlevo-stepper .measure {
    min-width: 2ch;
    text-align: center;
    overflow-wrap: normal;
  }
  .tlevo-stepper button:is(:hover, :focus-visible) {
    background: var(--color-walnut);
    color: var(--color-honey);
  }
  @media (prefers-reduced-motion: no-preference) {
    .tlevo-stepper button { transition: background-color .16s, color .16s, transform .2s; }
    .tlevo-stepper button:active { transform: scale(.88); }
  }
  @media (min-width: 58.001rem) and (max-height: 52rem) {
    .tlevo-dish { padding-block: .875rem; --dish-gap: 1rem; }
    .tlevo-dish h3 { font-size: clamp(2rem, 5.8svh, 3rem); }
    .tlevo-dish-description { font-size: 1rem; margin-top: .75rem; }
    .tlevo-nutrition { padding-block: .75rem; }
    .tlevo-recipe { row-gap: .575rem; }
    .tlevo-dish-buy { margin-top: 1.25rem; }
  }
  @media (max-width: 42rem) {
    .tlevo-dish { padding-block: 1.25rem .25rem; }
    .tlevo-recipe { gap: .75rem .625rem; grid-template-columns: 5.5rem minmax(0, 1fr); }
    .tlevo-dish h3 { font-size: clamp(1.875rem, 8.35vw, 2.625rem); }
    .tlevo-dish-price { font-size: 1.0625rem; }
    .tlevo-nutrition { grid-template-columns: .83fr 1.2fr 1fr; gap: .375rem; }
    .tlevo-nutrition dt { font-size: .75rem; }
    .tlevo-nutrition dd { font-size: .875rem; }
    .tlevo-dish-buy .button { flex-basis: 9.5rem; padding-inline: .75rem; }
  }
  @media (max-width: 22.5rem) {
    .tlevo-nutrition { grid-template-columns: auto 1fr; row-gap: .5rem; }
    .tlevo-nutrition > div { display: contents; }
    .tlevo-nutrition dd { text-align: right; }
    .tlevo-dish-buy .tlevo-stepper { width: 100%; justify-content: space-between; }
  }
`;

interface PortionProps {
  readonly name: string;
  readonly quantity: number;
  readonly changeAction: (quantity: number) => void;
}

export function PortionControl({ name, quantity, changeAction }: PortionProps) {
  const { t } = useLocale();
  const minus = quantity === 1 ? t.preorder.remove : t.preorder.decrease;
  return (
    <div className="tlevo-stepper" role="group" aria-label={`${t.preorder.quantity} · ${name}`}>
      <button type="button" aria-label={`${minus} · ${name}`} title={minus}
        onClick={() => changeAction(quantity - 1)}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M3 9h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      <span className="measure">{quantity}</span>
      <button type="button" aria-label={`${t.preorder.increase} · ${name}`} title={t.preorder.increase}
        onClick={() => changeAction(quantity + 1)}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M3 9h12M9 3v12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}

interface DishCardProps extends Omit<PortionProps, "name"> {
  readonly dish: Dish;
  readonly reviewAction: () => void;
}

export function DishCard({ dish, quantity, changeAction, reviewAction }: DishCardProps) {
  const { t, locale } = useLocale();
  const title = useId();
  const buy = useRef<HTMLButtonElement>(null);
  const copy = t.dishes[dish.id];
  const price = formatPrice(locale, dish.priceKopiyky);
  const allergens = new Intl.ListFormat(LOCALE_TAGS[locale], { type: "conjunction" })
    .format(dish.allergens.map((id, index) => index === 0 ? t.allergens[id]
      : t.allergens[id].toLocaleLowerCase(LOCALE_TAGS[locale])));
  const inOrder = quantity > 0;

  return (
    <article className="tlevo-dish" aria-labelledby={title}>
      <style href="tlevo-dish-card" precedence="components">{styles}</style>
      <div className="tlevo-dish-top">
        <h3 id={title}>{copy.name}</h3>
        <data className="measure tlevo-dish-price" value={dish.priceKopiyky / 100}
          aria-label={`${t.menu.price} · ${price}`}>{price}</data>
      </div>
      <p className="tlevo-dish-description">{copy.description}</p>
      <dl className="measure tlevo-nutrition">
        <div>
          <dt>{t.menu.portion}</dt>
          <dd>{formatPortion(locale, dish.portion)}</dd>
        </div>
        <div>
          <dt>{t.menu.calories}</dt>
          <dd>{dish.kcal} {t.units.kcal}</dd>
        </div>
        <div>
          <dt>{t.menu.preparation}</dt>
          <dd><time dateTime={`PT${dish.preparationMinutes}M`}>{dish.preparationMinutes} {t.units.minutes}</time></dd>
        </div>
      </dl>
      <dl className="tlevo-recipe">
        <dt>{t.menu.ingredients}</dt><dd>{copy.ingredients}</dd>
        {allergens && <><dt>{t.menu.allergens}</dt><dd>{allergens}</dd></>}
        <dt>{t.menu.pairing}</dt><dd>{copy.pairing}</dd>
      </dl>
      <div className="tlevo-dish-buy">
        {inOrder && (
          <PortionControl name={copy.name} quantity={quantity} changeAction={(next) => {
            if (!next) buy.current?.focus({ preventScroll: true });
            changeAction(next);
          }} />
        )}
        <button ref={buy} type="button" className="button"
          aria-haspopup={inOrder ? "dialog" : undefined}
          onClick={inOrder ? reviewAction : () => changeAction(1)}>
          {inOrder ? t.menu.viewOrder : t.menu.add}
          <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor"
            strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={inOrder ? "M3 10h14m-6-6 6 6-6 6" : "M3 10h14M10 3v14"} />
          </svg>
        </button>
      </div>
    </article>
  );
}
