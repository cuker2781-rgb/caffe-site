import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { cache, type ReactNode } from "react";
import {
  DEFAULT_LOCALE,
  LOCALE_STORAGE_KEY,
  LOCALE_TAGS,
  dictionaries,
  isLocale,
} from "@/i18n/dictionaries";

import "@fontsource/cormorant-garamond/500.css";
import "@fontsource-variable/manrope/wght.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./globals.css";

// The document and its metadata share one language decision per request.
const getLocale = cache(async () => {
  const saved = (await cookies()).get(LOCALE_STORAGE_KEY)?.value;
  return isLocale(saved) ? saved : DEFAULT_LOCALE;
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
  themeColor: "#14110f",
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const { brand, meta } = dictionaries[locale];

  return {
    ...meta,
    applicationName: brand,
    openGraph: {
      ...meta,
      type: "website",
      siteName: brand,
      locale: LOCALE_TAGS[locale].replace("-", "_"),
    },
  };
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const locale = await getLocale();

  return (
    <html lang={locale} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
