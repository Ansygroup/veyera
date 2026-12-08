import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

export type Lang = "en" | "ar";

interface I18n {
  lang: Lang;
  dir: "ltr" | "rtl";
  setLang: (lang: Lang) => void;
  /** Take the showroom's own default language, unless the visitor picked one. */
  applyDefault: (lang: Lang) => void;
  toggle: () => void;
  /** Pick the Arabic string when the site is in Arabic, otherwise English. */
  t: (en: string, ar: string) => string;
}

const Ctx = createContext<I18n | null>(null);
const KEY = "veyra.lang.v1";

/** A language the visitor picked themselves (?lang= or the switch) outranks any
 *  showroom default, and is the only one worth remembering. */
function openingLanguage(): { lang: Lang; chosen: boolean } {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    if (fromUrl === "ar" || fromUrl === "en") return { lang: fromUrl, chosen: true };
  } catch {
    /* ignore */
  }
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "ar" || saved === "en") return { lang: saved, chosen: true };
  } catch {
    /* ignore */
  }
  return { lang: "en", chosen: false };
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const opening = useRef(openingLanguage());
  const chosen = useRef(opening.current.chosen);
  const [lang, setLangState] = useState<Lang>(opening.current.lang);

  const setLang = (next: Lang) => {
    chosen.current = true;
    setLangState(next);
  };

  const applyDefault = (next: Lang) => {
    if (chosen.current) return;
    setLangState((current) => (current === next ? current : next));
  };

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
    if (!chosen.current) return;
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      /* the site still switches for this session */
    }
  }, [lang]);

  const value = useMemo<I18n>(
    () => ({
      lang,
      dir: lang === "ar" ? "rtl" : "ltr",
      setLang,
      applyDefault,
      toggle: () => setLang(lang === "ar" ? "en" : "ar"),
      t: (en, ar) => (lang === "ar" ? ar : en),
    }),
    [lang],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const BODY_AR: Record<string, string> = {
  Coupe: "كوبيه",
  Sedan: "سيدان",
  SUV: "دفع رباعي",
  Hatchback: "هاتشباك",
  Convertible: "مكشوفة",
  Estate: "ستيشن",
  Pickup: "بيك أب",
};

const FUEL_AR: Record<string, string> = {
  Petrol: "بنزين",
  Hybrid: "هجينة",
  Electric: "كهربائية",
  Diesel: "ديزل",
};

const GEARBOX_AR: Record<string, string> = {
  Automatic: "أوتوماتيك",
  Manual: "مانيوال",
  CVT: "CVT",
  "Dual-clutch": "دبل كلتش",
};

const CONDITION_AR: Record<string, string> = { New: "جديدة", Used: "مستعملة" };

export const bodyName = (value: string, lang: Lang) =>
  lang === "ar" ? (BODY_AR[value] ?? value) : value;
export const fuelName = (value: string, lang: Lang) =>
  lang === "ar" ? (FUEL_AR[value] ?? value) : value;
export const gearboxName = (value: string, lang: Lang) =>
  lang === "ar" ? (GEARBOX_AR[value] ?? value) : value;
export const conditionName = (value: string, lang: Lang) =>
  lang === "ar" ? (CONDITION_AR[value] ?? value) : value;

export const useI18n = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
};
