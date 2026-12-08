export const money = (n: number, cents = false) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });

export const km = (n: number, units: "km" | "mi" = "km") =>
  units === "km"
    ? `${n.toLocaleString("en-US")} km`
    : `${Math.round(n * 0.621371).toLocaleString("en-US")} mi`;

export const compact = (n: number) =>
  n >= 1000 ? `$${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k` : `$${n}`;

export const monthName = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric" });

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

export const initials = (brand: string) => brand.slice(0, 2).toUpperCase();

export const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Deterministic small hash so demo data stays stable between renders. */
export const seed = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 1000) / 1000;
};
