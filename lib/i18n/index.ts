import { zh } from "./zh";
import type { TranslationKey } from "./zh";
import { en } from "./en";

export type Locale = "zh" | "en";

export const defaultLocale: Locale = "zh";
export const locales: Locale[] = ["zh", "en"];

const translations: Record<Locale, Record<TranslationKey, string>> = {
  zh,
  en,
};

export function getTranslation(locale: Locale): (key: TranslationKey) => string {
  const dict = translations[locale] ?? zh;
  return (key: TranslationKey): string => dict[key] ?? zh[key] ?? key;
}

export type { TranslationKey } from "./zh";
