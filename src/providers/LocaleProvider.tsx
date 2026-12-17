"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  LOCALE_STORAGE_KEY,
  LOCALE_TAGS,
  dictionaries,
  isLocale,
  type Dictionary,
} from "@/i18n/dictionaries";
import type { Locale } from "@/types/bistro";

interface LocaleContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: Dictionary;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);
const cookiePrefix = `${LOCALE_STORAGE_KEY}=`;

function savedLocale(): Locale | undefined {
  try {
    const cookie = document.cookie.split(/;\s*/).find((part) => part.startsWith(cookiePrefix));
    const value = cookie?.slice(cookiePrefix.length);
    if (isLocale(value)) return value;
  } catch {
    // Some embedded browsers block cookies but still provide local storage.
  }
  try {
    const value = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(value)) return value;
  } catch {
    // The in-memory choice remains available in restricted browsing modes.
  }
  return undefined;
}

function persistLocale(locale: Locale) {
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${cookiePrefix}${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  } catch {
    // Local storage can still restore the preference after a reload.
  }
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // The server can still read the cookie when local storage is unavailable.
  }
}

function syncDocument(locale: Locale) {
  const { meta } = dictionaries[locale];
  document.documentElement.lang = locale;
  document.title = meta.title;
  const fields = {
    'meta[name="description"]': meta.description,
    'meta[property="og:title"]': meta.title,
    'meta[property="og:description"]': meta.description,
    'meta[property="og:locale"]': LOCALE_TAGS[locale].replace("-", "_"),
  };
  for (const [selector, content] of Object.entries(fields)) {
    const tag = document.querySelector<HTMLMetaElement>(selector);
    if (tag) tag.content = content;
  }
}

interface LocaleProviderProps {
  readonly initialLocale: Locale;
  readonly children: ReactNode;
}

export function LocaleProvider({ initialLocale, children }: LocaleProviderProps) {
  // Use the server value for hydration. Reading storage during render can change the HTML.
  const [locale, updateLocale] = useState(initialLocale);

  const setLocale = useCallback((next: Locale) => {
    if (!isLocale(next)) return;
    updateLocale(next);
    persistLocale(next);
  }, []);

  useLayoutEffect(() => {
    const saved = savedLocale();
    if (saved) updateLocale(saved);
  }, []);

  useLayoutEffect(() => {
    syncDocument(locale);
  }, [locale]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === LOCALE_STORAGE_KEY && isLocale(event.newValue)) {
        updateLocale(event.newValue);
      }
    }
    function onPageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      const saved = savedLocale();
      if (saved) updateLocale(saved);
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  const value = useMemo(
    () => ({ locale, setLocale, t: dictionaries[locale] }),
    [locale, setLocale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const context = useContext(LocaleContext);
  if (!context) throw new Error("useLocale must be used inside LocaleProvider");
  return context;
}
