"use client";

import { LOCALE_LABELS } from "@/i18n/dictionaries";
import { useLocale } from "@/providers/LocaleProvider";
import { LOCALES } from "@/types/bistro";

const styles = `
  .tlevo-language {
    position: relative;
    display: inline-grid;
    grid-template-columns: repeat(2, minmax(2.75rem, 1fr));
    align-items: center;
    flex: none;
    color: var(--color-oat);
    font: 650 0.875rem/1 var(--font-sans);
    letter-spacing: 0.065em;
    vertical-align: middle;
  }

  .tlevo-language button {
    padding: 0 0.625rem;
    min-block-size: 2.75rem;
    border: 0;
    border-radius: 0.375rem;
    background: transparent;
    color: inherit;
    font: inherit;
    letter-spacing: inherit;
    white-space: nowrap;
  }

  .tlevo-language button:hover { color: var(--color-cream); }
  .tlevo-language button[aria-pressed="true"] { color: var(--color-honey); }
  .tlevo-language button:focus-visible { outline-offset: -2px; }

  .tlevo-language::before,
  .tlevo-language::after {
    content: "";
    position: absolute;
    pointer-events: none;
  }

  .tlevo-language::before {
    left: 50%;
    top: calc(50% - 0.4rem);
    height: 0.8rem;
    border-left: 1px solid var(--control-line);
  }

  .tlevo-language::after {
    left: 0;
    bottom: 0.375rem;
    width: 50%;
    height: 2px;
    background: linear-gradient(var(--color-brass), var(--color-brass)) center / 1.25rem 100% no-repeat;
  }

  .tlevo-language[data-locale="en"]::after { transform: translateX(100%); }

  @media (prefers-reduced-motion: no-preference) {
    .tlevo-language::after { transition: transform 340ms var(--ease-settle); }
    .tlevo-language button { transition: color 180ms, transform 180ms var(--ease-settle); }
    .tlevo-language button:active { transform: scale(0.94); }
  }

  @media (forced-colors: active) {
    .tlevo-language button[aria-pressed="true"] {
      text-decoration: underline 2px;
      text-underline-offset: 0.3em;
    }
  }
`;

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useLocale();

  return (
    <div className="tlevo-language" data-locale={locale} role="group" aria-label={t.language.label}>
      <style href="tlevo-language" precedence="components">{styles}</style>
      {LOCALES.map((option) => (
        <button
          key={option}
          type="button"
          aria-label={`${LOCALE_LABELS[option]} · ${t.language[option]}`}
          aria-pressed={locale === option}
          title={t.language[option]}
          onClick={() => setLocale(option)}
        >
          {LOCALE_LABELS[option]}
        </button>
      ))}
    </div>
  );
}
