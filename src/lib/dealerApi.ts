// Thin client for the Veyera dealer API (Cloudflare Worker + D1 + R2).

const BASE =
  typeof location !== "undefined" && location.pathname.startsWith("/preview/veyera") ? "/preview/veyera" : "";
export const API = `${BASE}/api`;

export type CarStatus = "available" | "reserved" | "sold";

export type DealerLead = { id: string; phone: string; message: string | null; created_at: string; car_id: string | null; status: string; notes: string | null; next_follow_up_at: string | null; customer_id: string | null; make: string | null; model: string | null; year: number | null; customer_name: string | null; };

export interface DealerImage {
  id: string;
  url: string;
  key?: string;
}

export interface DealerCar {
  id: string;
  make: string;
  model: string;
  year: number;
  price: number;
  mileage: number;
  fuel: string;
  gearbox: string;
  body: string;
  color: string;
  car_condition?: string;
  description: string;
  status: CarStatus;
  created_at: string;
  updated_at: string;
  images: DealerImage[];
}

export interface Dealer {
  id?: string;
  slug: string;
  name: string;
  city: string;
  email?: string;
  phone: string;
  whatsapp: string;
  currency: string;
  /** The showroom's own look. Every field is null until the dealer fills it in. */
  brand_color: string | null;
  address: string | null;
  hours: string | null;
  about: string | null;
  map_url: string | null;
  lat: number | null;
  lon: number | null;
  logo_url: string | null;
  /** The language the showroom opens in for a visitor who has not chosen one. */
  default_lang?: string;
  /** The same fields again in the other language, once a dealer fills them in. */
  name_en?: string | null;
  about_en?: string | null;
  address_en?: string | null;
  hours_en?: string | null;
}

/** A language switch only earns its place when the showroom's own words exist in
 *  both languages. A dealer fills one set of fields, so today it stays hidden:
 *  flipping the page to English would leave their Arabic text sitting inside an
 *  English page, which reads worse than no switch at all. */
export const hasBothLanguages = (dealer: Dealer): boolean =>
  Boolean(dealer.name_en || dealer.about_en || dealer.address_en || dealer.hours_en);

export type BrandDraft = {
  default_lang: string;
  name: string;
  city: string;
  slug: string;
  brand_color: string;
  address: string;
  hours: string;
  whatsapp: string;
  about: string;
  map_url: string;
};

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isForm = typeof FormData !== "undefined" && init.body instanceof FormData;
  const res = await fetch(API + path, {
    credentials: "same-origin",
    ...init,
    headers: {
      ...(init.body && !isForm ? { "content-type": "application/json" } : {}),
      ...(init.headers || {}),
    },
  });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const body = (data || {}) as { message?: string; error?: string };
    throw new ApiError(body.message || `Request failed (${res.status})`, res.status, body.error || "error");
  }
  return data as T;
}

export const dealerApi = {
  me: () => request<{ dealer: Dealer }>("/dealer/me"),
  register: (payload: {
    name: string;
    city: string;
    email: string;
    password: string;
    phone?: string;
    whatsapp?: string;
    code?: string;
  }) => request<{ dealer: Dealer }>("/dealer/register", { method: "POST", body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) =>
    request<{ dealer: Dealer }>("/dealer/login", { method: "POST", body: JSON.stringify(payload) }),
  logout: () => request<{ ok: boolean }>("/dealer/logout", { method: "POST" }),
  cars: () => request<{ cars: DealerCar[] }>("/dealer/cars"),
  leads: () => request<{ leads: DealerLead[] }>("/dealer/leads"),
  createCar: (payload: Record<string, unknown>) =>
    request<{ car: DealerCar }>("/dealer/cars", { method: "POST", body: JSON.stringify(payload) }),
  importCars: (rows: Record<string, unknown>[]) =>
    request<{ inserted: number; skipped: { line: number; reason: string }[] }>("/dealer/import", {
      method: "POST",
      body: JSON.stringify({ rows }),
    }),
  updateCar: (id: string, payload: Record<string, unknown>) =>
    request<{ car: DealerCar }>(`/dealer/cars/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteCar: (id: string) => request<{ ok: boolean }>(`/dealer/cars/${id}`, { method: "DELETE" }),
  uploadImages: (id: string, files: File[]) => {
    const form = new FormData();
    files.forEach((f) => form.append("images", f));
    return request<{ images: DealerImage[] }>(`/dealer/cars/${id}/images`, { method: "POST", body: form });
  },
  deleteImage: (id: string) => request<{ ok: boolean }>(`/dealer/images/${id}`, { method: "DELETE" }),
  saveBrand: (payload: BrandDraft) =>
    request<{ dealer: Dealer }>("/dealer/brand", { method: "POST", body: JSON.stringify(payload) }),
  uploadLogo: (file: File) => {
    const form = new FormData();
    form.append("logo", file);
    return request<{ dealer: Dealer }>("/dealer/logo", { method: "POST", body: form });
  },
  removeLogo: () => request<{ dealer: Dealer }>("/dealer/logo", { method: "DELETE" }),
  publicDealer: (slug: string) =>
    request<{ dealer: Dealer; cars: DealerCar[] }>(`/public/dealer/${encodeURIComponent(slug)}`),
  sendLead: (payload: { car_id: string; name: string; phone: string; message?: string }) =>
    request<{ ok: boolean; lead_id: string; dealer: { name: string; slug: string } }>("/public/leads", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  chat: (slug: string, messages: { role: "user" | "assistant"; content: string }[]) =>
    request<{ reply: string; engine: string; car: { id: string; title: string; price: number; mileage: number; fuel: string; gearbox: string } | null }>(
      "/public/chat",
      { method: "POST", body: JSON.stringify({ slug, messages }) },
    ),
  publicCar: (id: string) =>
    request<{ car: DealerCar; dealer: Dealer }>(`/public/cars/${encodeURIComponent(id)}`),
};

export const fmtPrice = (value: number, currency = "EGP") =>
  `${Number(value || 0).toLocaleString("en-US")} ${currency}`;

export const fmtKm = (value: number) => `${Number(value || 0).toLocaleString("en-US")} km`;

export function waLink(phone: string, text: string, countryCode = "20") {
  let digits = (phone || "").replace(/[^\d]/g, "");
  if (!digits) return "";
  // A dealer types their number the local way (01001234567); wa.me needs the
  // international one, so a leading zero becomes the country code.
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = countryCode + digits.replace(/^0+/, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
