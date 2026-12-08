export const CAR_CONDITIONS = ["new", "used_excellent", "needs_work"] as const;
export type CarCondition = (typeof CAR_CONDITIONS)[number];

const LABELS: Record<CarCondition, { ar: string; en: string }> = {
  new: { ar: "جديدة", en: "New" },
  used_excellent: { ar: "مستعملة بحالة ممتازة", en: "Used, excellent condition" },
  needs_work: { ar: "تحتاج شغل", en: "Needs work" },
};

export const isCarCondition = (v: string): v is CarCondition =>
  (CAR_CONDITIONS as readonly string[]).includes(v);

export const carConditionLabel = (value: string, lang: "ar" | "en") => {
  if (!value || !isCarCondition(value)) return "";
  return LABELS[value][lang];
};
