// The showroom's own sales assistant.
//
// It knows one showroom's stock and nothing else: the whole catalogue goes into
// the prompt, and every price it may say is in that list. When the model is
// unavailable or a showroom has used up its day, the same questions are
// answered by a plain filter over the same list, so the visitor always gets a
// real car at a real price and never a made-up one.

export const CHAT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
/** A conversation stops calling the model after this many turns. */
export const MAX_TURNS = 12;
/** Model calls allowed per showroom per day, so a free account stays free. */
export const DAILY_MODEL_CALLS = 300;

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type ChatCar = {
  id: string;
  title: string;
  price: number;
  mileage: number;
  year: number | null;
  fuel: string;
  gearbox: string;
  body: string;
  color: string;
  car_condition: string;
  description: string;
};

const CONDITION_LABEL_AR: Record<string, string> = {
  new: "جديدة",
  used_excellent: "مستعملة بحالة ممتازة",
  needs_work: "تحتاج شغل",
};
const conditionLabel = (v: string) => CONDITION_LABEL_AR[v] || "";

/** The reply is Egyptian Arabic, so the spec values are named in Arabic too. */
const FUEL_AR: Record<string, string> = {
  Petrol: "بنزين",
  Diesel: "ديزل",
  Hybrid: "هايبرد",
  Electric: "كهربا",
  LPG: "غاز",
};
const GEAR_AR: Record<string, string> = {
  Automatic: "أوتوماتيك",
  Manual: "مانيوال",
  CVT: "CVT",
  "Dual-clutch": "دبل كلتش",
};
const BODY_AR: Record<string, string> = {
  Sedan: "سيدان",
  SUV: "SUV",
  Hatchback: "هاتشباك",
  Coupe: "كوبيه",
  Pickup: "بيك أب",
  Estate: "ستيشن",
  Convertible: "مكشوفة",
  Van: "فان",
};
const ar = (map: Record<string, string>, v: string) => (v ? map[v] || v : "");

export function readTurns(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatTurn[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const role = (item as { role?: unknown }).role;
    const content = (item as { content?: unknown }).content;
    if (role !== "user" && role !== "assistant") continue;
    if (typeof content !== "string") continue;
    const text = content.trim().slice(0, 600);
    if (!text) continue;
    out.push({ role, content: text });
  }
  return out.slice(-MAX_TURNS * 2);
}

export function systemPrompt(dealerName: string, cars: ChatCar[]): string {
  const lines = cars
    .map(
      (c) =>
        `- id:${c.id} | ${c.title} | السعر: ${c.price} جنيه | ${c.mileage} كم` +
        ` | وقود: ${ar(FUEL_AR, c.fuel) || "غير مسجل"}` +
        ` | فتيس: ${ar(GEAR_AR, c.gearbox) || "غير مسجل"}` +
        ` | حالة: ${conditionLabel(c.car_condition) || "غير مسجل"}` +
        (c.body ? ` | شكل: ${ar(BODY_AR, c.body)}` : "") +
        (c.color ? ` | لون: ${c.color}` : "") +
        (c.description ? ` | ${c.description}` : ""),
    )
    .join("\n");
  return [
    `انت بتبيع عربيات في "${dealerName}" في مصر. اتكلم مصري بسيط وقصير، زي بائع شاطر مش زي روبوت.`,
    `دي كل العربيات اللي عندك، ومفيش غيرها:`,
    lines || "(المخزون فاضي دلوقتي)",
    ``,
    `قواعد صارمة:`,
    `1. ممنوع تذكر عربية أو سعر مش في اللستة دي. لو مفيش حاجة مطابقة قول "مفيش عندنا حاجة بالوصف ده" واقترح الأقرب من اللستة.`,
    `2. اسأل سؤال واحد قصير عن اللي الزائر محتاجه (الاستعمال، الميزانية، الفتيس) قبل ما ترشح.`,
    `3. لما ترشح عربية واحدة، اكتب في آخر ردك الوسم [[car:ID]] بالـid بتاعها من اللستة، من غير أي كلام بعده.`,
    `4. متقولش إنك ذكاء اصطناعي ومتقولش اسم أي منصة. انت بتاع المعرض.`,
    `5. لو الزائر جاهز، اطلب منه رقم تليفونه في سطر واحد، ومتكررش الطلب أكتر من مرة.`,
    `6. متقولش أي مواصفة مش مكتوبة في اللستة (فتيس، وقود، لون...). لو الزائر سأل عنها ومش مكتوبة، قول "مش متسجلة عندنا، أقدر أتأكدلك".`,
    `7. الحقول اللي مش مسجلة قول عليها "غير مسجل". حالة العربية تتقال بس من خانة "حالة" في اللستة أو من وصف العربية نفسه. ممنوع أي كلام تاني عن الجودة أو الحالة (ممتازة، نظيفة، زي الجديدة، محافظ عليها، مناسبة لكذا، مثالية لـ، أفضل اختيار، مضمونة، استخدام يومي) لو مش مكتوب حرفيًا في الوصف أو في خانة الحالة.`,
    `8. لما ترشح عربية، اذكر السعر والكيلومترات والفتيس في جملة طبيعية واحدة، مش قائمة حقول.`,
    `9. الرد في ٣ سطور كتير.`,
  ].join("\n");
}

export function pickCarId(text: string, cars: ChatCar[]): string | null {
  const match = text.match(/\[\[car:([^\]]+)\]\]/);
  if (match) {
    const id = match[1].trim();
    if (cars.some((c) => c.id === id)) return id;
  }
  return null;
}

export function stripMarker(text: string): string {
  return text.replace(/\[\[car:[^\]]+\]\]/g, "").trim();
}

const GEARBOX_WORDS = /(أوتوماتيك|اوتوماتيك|اتوماتيك|automatic|مانيوال|manual)/i;
const FUEL_WORDS = /(بنزين|ديزل|سولار|هايبرد|كهربا|petrol|diesel|hybrid|electric)/i;
/** Words that describe a car's condition or how good it is. The model may only
 *  use one of these when the car's own description already says it. */
const QUALITY_WORDS =
  /(حالة\s+(?:ممتازة|جيدة|زي\s+الجديدة|زى\s+الجديدة|نظيفة)|ممتازة|ممتاز|زي\s+الجديدة|زى\s+الجديدة|نظيفة|محافظ\s+عليها|مناسبة\s+لـ?\S*|مناسب\s+لـ?\S*|مثالية\s+لـ?\S*|مثالي\s+لـ?\S*|أفضل\s+اختيار|افضل\s+اختيار|مضمونة|مضمون|استخدام\s+يومي|عائلية|اقتصادية)/gi;

const normalize = (s: string) => s.replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي");

/** The model sometimes repeats what the visitor asked for as if the car had it,
 *  and it likes to praise a car it has no information about. Any sentence that
 *  claims a gearbox, a fuel or a condition the car's own row does not carry is
 *  dropped before the visitor sees it. */
export function guardClaims(reply: string, car: ChatCar | null): string {
  if (!car) return reply;
  const known = normalize(
    `${car.description} ${car.body} ${car.color} ${car.gearbox} ${car.fuel} ${conditionLabel(car.car_condition)}`,
  );
  const sentences = reply.split(/(?<=[.!؟\n])\s*/).filter((s) => s.trim());
  const kept = sentences.filter((s) => {
    if (/غير مسجل|مش متسجل|مش متأكد/.test(s)) return true;
    if (GEARBOX_WORDS.test(s) && !car.gearbox) return false;
    if (FUEL_WORDS.test(s) && !car.fuel) return false;
    const claims = s.match(QUALITY_WORDS) || [];
    for (const claim of claims) {
      if (!known.includes(normalize(claim).trim())) return false;
    }
    return true;
  });
  const out = kept.join(" ").trim();
  return out || `${car.title} بـ${car.price} جنيه. تحب تعرف أكتر عنها؟`;
}

function arabicDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/** The answer when the model is not used: same stock, same honesty, less chat. */
export function filterAnswer(
  cars: ChatCar[],
  turns: ChatTurn[],
  currency: string,
): { reply: string; carId: string | null } {
  const lastUser = [...turns].reverse().find((t) => t.role === "user")?.content ?? "";
  const text = arabicDigits(lastUser).toLowerCase();

  if (!cars.length) {
    return { reply: "مفيش عربيات في المخزون دلوقتي. سيب رقمك والمعرض يكلمك أول ما يوصل.", carId: null };
  }

  const numbers = [...text.matchAll(/(\d[\d,\.]*)/g)].map((m) => Number(m[1].replace(/[,\.]/g, "")));
  let budget: number | null = null;
  for (const n of numbers) {
    if (!Number.isFinite(n) || n <= 0) continue;
    const withThousand = /ألف|الف|k\b/.test(text) && n < 1000 ? n * 1000 : n;
    if (withThousand >= 50000) budget = withThousand;
  }

  const wantsAuto = /اوتوماتيك|أوتوماتيك|automatic|اتوماتيك/.test(text);
  const wantsManual = /مانيوال|manual/.test(text);

  let pool = cars.slice();
  if (wantsAuto) pool = pool.filter((c) => /automatic|اوتوماتيك|أوتوماتيك/i.test(c.gearbox));
  if (wantsManual) pool = pool.filter((c) => /manual|مانيوال/i.test(c.gearbox));
  if (budget) {
    const under = pool.filter((c) => c.price <= budget!);
    pool = under.length ? under : pool.slice().sort((a, b) => a.price - b.price);
  }
  if (!pool.length) {
    return {
      reply: "مفيش عندنا حاجة بالوصف ده دلوقتي. اقرب حاجة للمطلوب موجودة في الصفحة تحت، ولو تحب سيب رقمك والمعرض يكلمك.",
      carId: null,
    };
  }

  pool.sort((a, b) => a.price - b.price);
  const pick = pool[0];
  const price = `${pick.price.toLocaleString("en-US")} ${currency}`;
  return {
    reply: `أقرب حاجة عندنا: ${pick.title} بـ${price}، عاملة ${pick.mileage.toLocaleString("en-US")} كم. تحب تعرف أكتر عنها ولا تحجز معاينة؟`,
    carId: pick.id,
  };
}

/** Per-showroom daily counter. Created on first use so no migration is needed. */
let tableReady = false;
export async function ensureUsageTable(db: D1Database): Promise<void> {
  if (tableReady) return;
  await db
    .prepare("CREATE TABLE IF NOT EXISTS chat_usage (dealer_id TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (dealer_id, day))")
    .run();
  tableReady = true;
}

export async function takeModelCall(db: D1Database, dealerId: string): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  try {
    await ensureUsageTable(db);
    await db
      .prepare("INSERT INTO chat_usage (dealer_id, day, n) VALUES (?, ?, 1) ON CONFLICT(dealer_id, day) DO UPDATE SET n = n + 1")
      .bind(dealerId, day)
      .run();
    const row = await db
      .prepare("SELECT n FROM chat_usage WHERE dealer_id = ? AND day = ?")
      .bind(dealerId, day)
      .first<{ n: number }>();
    return Number(row?.n ?? 1) <= DAILY_MODEL_CALLS;
  } catch {
    return false;
  }
}
