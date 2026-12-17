import { cookies } from "next/headers";
import { DiningRoom, Kitchen } from "@/components/kitchen/Kitchen";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { Menu3D } from "@/components/three/DishViewer";
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, isLocale } from "@/i18n/dictionaries";
import { LocaleProvider } from "@/providers/LocaleProvider";

export default async function HomePage() {
  const saved = (await cookies()).get(LOCALE_STORAGE_KEY)?.value;
  const locale = isLocale(saved) ? saved : DEFAULT_LOCALE;

  return (
    <LocaleProvider initialLocale={locale}>
      <Header />
      <main id="main-content" tabIndex={-1}>
        <DiningRoom>
          <Menu3D />
        </DiningRoom>
        <Kitchen />
      </main>
      <Footer />
    </LocaleProvider>
  );
}
