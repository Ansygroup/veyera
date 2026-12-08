import type { Lang } from "./i18n";

/** The three states a car can be in, said in the language the page is in. */
const LABELS: Record<string, { en: string; ar: string }> = {
  available: { en: "Available", ar: "متاحة" },
  reserved: { en: "Reserved", ar: "محجوزة" },
  sold: { en: "Sold", ar: "متباعة" },
};

export function statusLabel(status: string, lang: Lang): string {
  const row = LABELS[status];
  if (!row) return status;
  return lang === "ar" ? row.ar : row.en;
}
