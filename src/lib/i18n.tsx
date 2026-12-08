import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export type Lang = "en" | "ar";

interface I18n {
  lang: Lang;
  dir: "ltr" | "rtl";
  setLang: (lang: Lang) => void;
  toggle: () => void;
  /** Pick the Arabic string when the site is in Arabic, otherwise English. */
  t: (en: string, ar: string) => string;
}

const Ctx = createContext<I18n | null>(null);
const KEY = "veyra.lang.v1";

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get("lang");
      if (fromUrl === "ar" || fromUrl === "en") return fromUrl;
    } catch {
      /* ignore */
    }
    try {
      return localStorage.getItem(KEY) === "ar" ? "ar" : "en";
    } catch {
      return "en";
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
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
