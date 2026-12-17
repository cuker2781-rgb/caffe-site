"use client";

import { Wordmark } from "@/components/layout/Header";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { useLocale } from "@/providers/LocaleProvider";

const styles = `
  .tlevo-footer {
    border-top: 1px solid var(--color-line);
    background: radial-gradient(ellipse at 75% 110%, #312318 0%, transparent 65%),
      var(--color-espresso);
    padding-block: clamp(1.5rem, 3vw, 3rem) 1.25rem;
  }

  .tlevo-footer-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
  }

  .tlevo-footer nav {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.25rem clamp(1.5rem, 4vw, 4rem);
    font-size: 1rem;
    font-weight: 550;
  }

  .tlevo-footer a {
    display: inline-flex;
    align-items: center;
    min-block-size: 2.75rem;
    text-underline-offset: 0.35em;
  }

  .tlevo-footer a:is(:hover, :focus-visible) {
    color: var(--color-honey);
    text-decoration: underline;
    text-decoration-thickness: 1px;
  }

  .tlevo-imprint {
    margin-block: clamp(2.5rem, 6vw, 6.25rem);
    color: var(--color-cream);
  }

  .tlevo-footer-base {
    padding-top: 1.125rem;
    border-top: 1px solid var(--color-line);
    font-size: 0.875rem;
    color: var(--color-oat);
  }
  .tlevo-footer-base a { color: var(--color-honey); }

  @media (max-width: 39rem) {
    .tlevo-footer-row:first-child { align-items: flex-start; }
    .tlevo-footer nav { flex-direction: column; align-items: flex-start; gap: 0; }
  }

  @media (prefers-reduced-motion: no-preference) {
    .tlevo-footer a { transition: color 180ms; }
  }
`;

export function Footer() {
  const { t } = useLocale();

  return (
    <footer className="tlevo-footer">
      <style href="tlevo-footer" precedence="components">{styles}</style>
      <div className="frame">
        <div className="tlevo-footer-row">
          <nav aria-label={t.footer.nav}>
            <a href="#menu">{t.nav.menu}</a>
            <a href="#booking">{t.nav.booking}</a>
            <a href="#kitchen">{t.nav.kitchen}</a>
          </nav>
          <LanguageSwitcher />
        </div>

        <div className="tlevo-imprint" role="img" aria-label={t.brand}>
          <Wordmark />
        </div>

        <div className="tlevo-footer-row tlevo-footer-base">
          <span>{t.hero.eyebrow}</span>
          <a href="#home">{t.footer.top}</a>
        </div>
      </div>
    </footer>
  );
}
