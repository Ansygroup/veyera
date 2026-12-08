import type { Car } from "../types";
import { CARS, DELIVERY, carBySlug } from "../data/cars";
import { money } from "./format";
import { monthlyPayment } from "./finance";

export interface AgentContext {
  saved: string[];
  compare: string[];
  name: string;
  lang?: "en" | "ar";
  orders?: { id: string; slug: string; status: string; placed: string }[];
}

export interface AgentBooking {
  slug: string;
  date: string;
  slot: string;
}

export interface AgentResult {
  text: string;
  cars: Car[];
  chips: string[];
  to?: string;
  toLabel?: string;
  booking?: AgentBooking;
}

export const SLOTS = ["09:00", "10:30", "12:00", "14:00", "15:30", "17:00"];

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const niceDate = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

const ARABIC_DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
};
const normalizeDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => ARABIC_DIGITS[d] ?? d);
const clean = (t: string) =>
  normalizeDigits(t)
    .toLowerCase()
    .replace(/[^a-z0-9\s\u0600-\u06FF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const STOP = new Set([
  "ev", "gt", "rs", "r", "coupe", "sedan", "sport", "pickup", "hatch",
  "estate", "crossover", "tourer", "line", "x", "v",
]);

const tokensOf = (c: Car) =>
  `${c.brand} ${c.model}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w));

const tokenIndex = new Map<string, Car[]>();
CARS.forEach((c) =>
  tokensOf(c).forEach((w) => {
    const list = tokenIndex.get(w) ?? [];
    list.push(c);
    tokenIndex.set(w, list);
  }),
);

const ALIASES: Record<string, string[]> = {
  "vantis-gt-r": ["gt r", "gtr", "gt-r"],
  "kestrel-r": ["r line", "r-line"],
  "marcel-gt-tourer": ["gt tourer"],
  "harlow-estate-40": ["estate 40"],
};

export function findCar(t: string): Car | undefined {
  const text = clean(t);
  for (const c of CARS) {
    const alias = ALIASES[c.slug] ?? [];
    if (alias.some((a) => text.includes(clean(a)))) return c;
  }
  for (const c of CARS) {
    if (!new RegExp(`\\b${c.brand.toLowerCase()}\\b`).test(text)) continue;
    if (tokensOf(c).some((w) => new RegExp(`\\b${w}\\b`).test(text))) return c;
  }
  for (const [word, list] of tokenIndex) {
    if (word.length >= 2 && list.length === 1 && new RegExp(`\\b${word}\\b`).test(text)) {
      return list[0];
    }
  }
  return undefined;
}

export function extractBudget(t: string): number | null {
  const k = t.match(/(\d{1,3}(?:[.,]\d{1,2})?)\s*(k|thousand)\b/);
  if (k) return Math.round(parseFloat(k[1].replace(",", ".")) * 1000);
  const dollars = t.match(/\$\s*([\d,]{3,})/);
  if (dollars) return parseInt(dollars[1].replace(/,/g, ""), 10);
  const bare = t.match(/(\d{1,3},\d{3})/);
  if (bare) return parseInt(bare[1].replace(/,/g, ""), 10);
  const after = t.match(
    /(?:under|below|less than|max|up to|budget(?: of)?|around|about)\s+\$?(\d{1,3})\b/,
  );
  if (after) return parseInt(after[1], 10) * 1000;
  return null;
}

const BODIES: [RegExp, Car["body"]][] = [
  [/\bsuv\b|crossover|4x4|off[- ]road|دفع رباعي/, "SUV"],
  [/\bsedan\b|saloon|سيدان/, "Sedan"],
  [/\bcoupe\b|coupé|كوبيه/, "Coupe"],
  [/\bhatch(back)?\b|هاتش/, "Hatchback"],
  [/\bconvertible\b|cabriolet|roadster|roof down|مكشوف/, "Convertible"],
  [/\bestate\b|\bwagon\b|long roof|ستيشن/, "Estate"],
  [/\bpickup\b|\btruck\b|بيك أب/, "Pickup"],
];

const FUELS: [RegExp, Car["fuel"]][] = [
  [/electric|\bev\b|battery|كهرباء/, "Electric"],
  [/hybrid|plug[- ]in|هجين/, "Hybrid"],
  [/diesel|ديزل/, "Diesel"],
  [/petrol|gasoline|gas\b|بنزين/, "Petrol"],
];

interface Filters {
  budget: number | null;
  body?: Car["body"];
  fuel?: Car["fuel"];
  seats: number;
  manual: boolean;
  awd: boolean;
  condition?: Car["condition"];
  brand?: string;
  fast: boolean;
  tow: boolean;
  longRange: boolean;
  cheap: boolean;
}

function readFilters(t: string): Filters {
  const budget = extractBudget(t);
  const body = BODIES.find(([re]) => re.test(t))?.[1];
  const fuel = FUELS.find(([re]) => re.test(t))?.[1];
  const seats = /\b(seven|7)[ -]?seat/.test(t)
    ? 7
    : /\b(five|5)[ -]?seat/.test(t)
      ? 5
      : 0;
  const brand = CARS.map((c) => c.brand).find((b) =>
    new RegExp(`\\b${b.toLowerCase()}\\b`).test(t),
  );
  const usedOnly = /\bused\b|second[- ]hand|pre[- ]owned/.test(t);
  const newOnly = /\bnew\b/.test(t) && !usedOnly;
  return {
    budget,
    body,
    fuel,
    seats,
    manual: /manual|stick shift|three pedal/.test(t),
    awd: /\bawd\b|all[- ]wheel|4wd/.test(t),
    condition: usedOnly ? "Used" : newOnly ? "New" : undefined,
    brand,
    fast: /fast|quick|performance|sport|fun|track|thrill/.test(t),
    tow: /\btow\b|trailer|boat|camper|caravan/.test(t),
    longRange: /range|long distance|commute|mileage/.test(t),
    cheap: /cheap|affordable|budget|first car|lowest price|inexpensive/.test(t),
  };
}

function applyFilters(f: Filters): Car[] {
  let pool = CARS.slice();
  if (f.budget) pool = pool.filter((c) => c.price <= f.budget!);
  if (f.body) pool = pool.filter((c) => c.body === f.body);
  if (f.fuel) pool = pool.filter((c) => c.fuel === f.fuel);
  if (f.seats) pool = pool.filter((c) => c.seats >= f.seats);
  if (f.manual) pool = pool.filter((c) => /manual/i.test(c.gearbox));
  if (f.awd) pool = pool.filter((c) => c.drive === "AWD");
  if (f.condition) pool = pool.filter((c) => c.condition === f.condition);
  if (f.brand) pool = pool.filter((c) => c.brand === f.brand);
  if (f.tow) pool = pool.filter((c) => c.seats >= 5 && c.power >= 300);
  if (f.longRange && f.fuel === "Electric") pool = pool.filter((c) => (c.range ?? 0) >= 450);
  if (f.fast) pool = pool.filter((c) => c.zeroTo100 <= 7);
  return pool.sort((a, b) => a.price - b.price);
}

const filterWords = (f: Filters): string[] => {
  const out: string[] = [];
  if (f.budget) out.push(`under ${money(f.budget)}`);
  if (f.body) out.push(f.body.toLowerCase());
  if (f.fuel) out.push(f.fuel.toLowerCase());
  if (f.seats) out.push(`${f.seats} seats`);
  if (f.manual) out.push("a manual");
  if (f.awd) out.push("all-wheel drive");
  if (f.condition) out.push(f.condition.toLowerCase());
  if (f.brand) out.push(f.brand);
  if (f.tow) out.push("towing");
  return out;
};

const listSay = (words: string[]) => {
  if (words.length <= 1) return words[0] ?? "";
  return `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
};

const carLine = (c: Car) =>
  `${c.year} ${c.brand} ${c.model} at ${money(c.price)} — ${c.power} hp, 0–100 in ${c.zeroTo100}s, ${c.fuel.toLowerCase()}`;

const bookingDate = (t: string): string => {
  const today = new Date();
  if (/\btoday\b/.test(t)) return iso(today);
  if (/\btomorrow\b/.test(t)) return iso(addDays(today, 1));
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const idx = days.findIndex((d) => new RegExp(`\\b${d}\\b`).test(t));
  if (idx >= 0) {
    let delta = (idx - today.getDay() + 7) % 7;
    if (delta === 0) delta = 7;
    return iso(addDays(today, delta));
  }
  const explicit = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (explicit) return explicit[0];
  return iso(addDays(today, 5));
};

const bookingSlot = (t: string): string => {
  const m = t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  if (!m) return "10:30";
  let h = parseInt(m[1], 10);
  const min = m[2] ?? "00";
  if (m[3] === "pm" && h < 12) h += 12;
  if (m[3] === "am" && h === 12) h = 0;
  const target = `${String(h).padStart(2, "0")}:${min}`;
  if (SLOTS.includes(target)) return target;
  const mins = (s: string) => parseInt(s.slice(0, 2), 10) * 60 + parseInt(s.slice(3), 10);
  return SLOTS.reduce((a, b) =>
    Math.abs(mins(b) - mins(target)) < Math.abs(mins(a) - mins(target)) ? b : a,
  );
};

const financeQuote = (car: Car) => {
  const onRoad = car.price + DELIVERY;
  const down = Math.round((onRoad * 0.1) / 50) * 50;
  const pay = monthlyPayment(onRoad - down, 4.9, 60);
  return { onRoad, down, pay };
};

const CHIP_BASE = ["Electric under $45k", "Seven seats", "Cheapest car"];

export function greeting(ctx: AgentContext): AgentResult {
  const ar = ctx.lang === "ar";
  const first = ctx.name.split(" ")[0] || (ar ? "هناك" : "there");
  return {
    text: ar
      ? `مرحبًا ${first} — أنا مساعد فييرا. أخبرني بميزانية أو نوع بدن أو المهمة التي يجب أن تؤديها السيارة، وسأعرض الإعلانات المطابقة وأجيب من البيانات الحقيقية. أستطيع أيضًا التحدث وصياغة رسائل.`
      : `Hi ${first} — I'm the Veyera concierge. Tell me a budget, a body style or the job the car has to do, and I'll pull the matching listings and answer from the real data. I can also speak and draft emails.`,
    cars: [],
    chips: ar
      ? ["كهرباء تحت 45k", "هاتش", "سبعة مقاعد", "قارن قائمتي", "احجز تجربة قيادة"]
      : ["Electric under $45k", "A manual hot hatch", "Seven seats", "Compare my shortlist", "Book a test drive"],
  };
}

export function answer(raw: string, ctx: AgentContext): AgentResult {
  const ar = ctx.lang === "ar";
  const t = raw.toLowerCase().trim();
  const text = clean(t);
  const car = findCar(text);
  const filters = readFilters(text);
  const chips = [...CHIP_BASE, "Compare my shortlist"].slice(0, 4);

  if (!t) {
    return { text: ar ? "اسألني عن المعرض، التمويل، أو تجارب القيادة." : "Ask me anything about the inventory, finance or test drives.", cars: [], chips };
  }

  if (/^(hi|hey|hello|yo|good (morning|afternoon|evening))\b/.test(t) || /who are you|what can you do/.test(t) || /مرحب|سلام|هلا/.test(t)) {
    return greeting(ctx);
  }

  /* ---------- test drive booking ---------- */
  if (/\bcancel\b|إلغاء/.test(t) && /drive|booking|appointment|قيادة|حجز/.test(t)) {
    return {
      text: ar ? "افتح القيادة واضغط إلغاء على الحجز — يُحرر الموعد فورًا، بلا مكالمة." : "Open Drives and hit cancel on the booking — it frees the slot immediately, no phone call needed.",
      cars: [],
      chips: ["Book another drive", "Delivery details", "Browse cars"],
      to: "/drives",
      toLabel: "Open my drives",
    };
  }
  if (/\bbook\b|\bschedule\b|test drive|appointment|احجز|حجز|تجربة قيادة/.test(t)) {
    const date = bookingDate(t);
    const slot = bookingSlot(t);
    if (!car) {
      return {
        text: ar ? `بسرور. أي سيارة؟ قل مثلًا "Vantis GT-R غدًا في 10:30" وسأضعها في حجوزاتك.` : `Happy to book one. Which car? Say something like "Vantis GT-R tomorrow at 10:30" and I'll put it in your drives.`,
        cars: [CARS[0], CARS[1], CARS[7]],
        chips: ["Vantis GT-R, tomorrow 10:30", "Lumen E7, Saturday 2pm", "Nuvo Uno, Friday 15:30"],
        to: "/drives",
        toLabel: "Test drives",
      };
    }
    return {
      text: ar ? `تم الحجز: ${car.brand} ${car.model} في ${niceDate(date)} الساعة ${slot} — 45 دقيقة في مركز دنفر، بلا عربون. يمكنك النقل أو الإلغاء تحت القيادة.` : `Booked: ${car.brand} ${car.model} on ${niceDate(date)} at ${slot} — 45 minutes at the Denver hub, no deposit. You can move or cancel it under Drives.`,
      cars: [car],
      chips: ["Finance this car", "Delivery details", "Cancel that booking"],
      to: "/drives",
      toLabel: "Open my drives",
      booking: { slug: car.slug, date, slot },
    };
  }

  /* ---------- finance ---------- */
  if (/monthly|per month|payment|finance|loan|apr|interest|installment|instalment|down payment|afford|قسط|شهري|تمويل|فائدة|دفعة/.test(t)) {
    const target = car ?? (ctx.compare[0] ? carBySlug(ctx.compare[0]) : undefined) ?? CARS[7];
    if (!target) {
      return { text: ar ? "أخبرني أي سيارة وسأحسب الدفع." : "Tell me which car and I'll work out a payment.", cars: [], chips };
    }
    const q = financeQuote(target);
    return {
      text: ar ? `${target.brand} ${target.model}: حوالي ${money(Math.round(q.pay))} شهريًا — دفعة أولى ${money(q.down)}، ${money(q.onRoad - q.down)} على 60 شهرًا بفائدة 4.9%، شامل ${money(DELIVERY)} تسليم. هذا أفضل عرض في اللوحة، not a credit commitment.` : `${target.brand} ${target.model}: about ${money(Math.round(q.pay))} a month — ${money(q.down)} down, ${money(q.onRoad - q.down)} over 60 months at 4.9% APR, including ${money(DELIVERY)} delivery. That is the best offer in the panel, not a credit commitment.`,
      cars: [target],
      chips: ["Show cheaper cars", "Compare lender offers", "Book a test drive"],
      to: `/finance/calculator?car=${target.slug}`,
      toLabel: "Open the calculator",
    };
  }

  /* ---------- comparison ---------- */
  if (/compare|versus|\bvs\b|difference between|مقارنة|مقابل/.test(t)) {
    const cars = ctx.compare.map((s) => carBySlug(s)).filter((c): c is Car => !!c);
    if (cars.length < 2) {
      return {
        text: ar ? `علبة المقارنة لديك ${cars.length} سيارة. أضف سيارتين على الأقل — اضغط الميزان على أي بطاقة — وسأعرض السعر والقوة وتكاليف التشغيل.` : `Your compare tray has ${cars.length} car${cars.length === 1 ? "" : "s"}. Add at least two — tap the scales on any card — and I'll line up price, power and running costs.`,
        cars,
        chips: ["Best value car", "Fastest car", "Cheapest car"],
        to: "/buy",
        toLabel: "Browse cars",
      };
    }
    const lines = cars.map(
      (c) =>
        `${c.brand} ${c.model}: ${money(c.price)}, ${c.power} hp, 0–100 in ${c.zeroTo100}s, ${c.seats} seats, ${c.fuel.toLowerCase()}`,
    );
    return {
      text: ar ? `إليك القائمة جنبًا إلى جنب. ${lines.join(". ")}. الأرخص هي ${[...cars].sort((a, b) => a.price - b.price)[0].brand} ${[...cars].sort((a, b) => a.price - b.price)[0].model}.` : `Here is the shortlist side by side. ${lines.join(". ")}. The cheapest is the ${[...cars].sort((a, b) => a.price - b.price)[0].brand} ${[...cars].sort((a, b) => a.price - b.price)[0].model}.`,
      cars: cars.slice(0, 3),
      chips: ["Finance the cheapest", "Book a test drive", "Show new cars"],
      to: "/saved/compare",
      toLabel: "Open comparison",
    };
  }

  /* ---------- superlatives ---------- */
  if (/cheapest|least expensive|lowest price|أرخص|أقل سعر/.test(t)) {
    const c = [...CARS].sort((a, b) => a.price - b.price)[0];
    return {
      text: ar ? `أرخص سيارة هنا هي ${carLine(c)}. ${c.tagline}` : `The cheapest car here is the ${carLine(c)}. ${c.tagline}`,
      cars: [c],
      chips: ["Show it", "Finance this car", "Under $30k"],
      to: `/car/${c.slug}`,
      toLabel: "Open listing",
    };
  }
  if (/(fastest|quickest|0 100|zero to|أسرع)/.test(t)) {
    const c = [...CARS].sort((a, b) => a.zeroTo100 - b.zeroTo100)[0];
    return {
      text: ar ? `الأسرع إلى 100 كم/س: ${carLine(c)}. ${c.highlights[0]}.` : `Quickest to 100 km/h: the ${carLine(c)}. ${c.highlights[0]}.`,
      cars: [c],
      chips: ["Most powerful car", "Finance this car", "Book a test drive"],
      to: `/car/${c.slug}`,
      toLabel: "Open listing",
    };
  }
  if (/most powerful|horsepower|fastest top speed|أقوى|قوة/.test(t)) {
    const c = [...CARS].sort((a, b) => b.power - a.power)[0];
    return {
      text: ar ? `الأكثر قوة: ${carLine(c)}، مع ${c.torque} نيوتن·متر وسرعة قصوى ${c.topSpeed} كم/س.` : `Most power: the ${carLine(c)}, with ${c.torque} Nm and a ${c.topSpeed} km/h top speed.`,
      cars: [c],
      chips: ["Cheapest car", "Compare my shortlist", "Book a test drive"],
      to: `/car/${c.slug}`,
      toLabel: "Open listing",
    };
  }
  if (/longest range|best range|أطول مدى|مدى/.test(t)) {
    const c = [...CARS].sort((a, b) => (b.range ?? 0) - (a.range ?? 0))[0];
    return {
      text: ar ? `أطول مدى: ${c.year} ${c.brand} ${c.model} بمدى ${c.range} كم، من ${money(c.price)}.` : `Longest range: the ${c.year} ${c.brand} ${c.model} at ${c.range} km, from ${money(c.price)}.`,
      cars: [c],
      chips: ["Electric under $45k", "Finance this car", "Book a test drive"],
      to: `/car/${c.slug}`,
      toLabel: "Open listing",
    };
  }

  /* ---------- orders ---------- */
  if (/\border\b|tracking|track my|when will it arrive|delivery status|طلب|تتبع|تسليم/.test(t)) {
    if (/cancel/.test(t)) {
      return {
        text: ar ? "افتح طلباتي وألغِ هناك — يُرد العربون إلى البطاقة الأصلية خلال ثلاثة أيام عمل." : "Open My orders and cancel there — the deposit is refunded to the original card within three working days.",
        cars: [],
        chips: ["Where is my order?", "Delivery details", "Browse cars"],
        to: "/finance/orders",
        toLabel: "Open my orders",
      };
    }
    const orders = ctx.orders ?? [];
    if (!orders.length) {
      return {
        text: ar ? "لا يوجد لديك طلب قيد التنفيذ. احجز أي سيارة بعربون 500 دولار وسأتابعه عبر الأوراق والتسليم." : "You don't have an order in progress yet. Reserve any car with a $500 deposit and I'll track it through paperwork and delivery.",
        cars: [],
        chips: ["How does the deposit work?", "Cheapest car", "Book a test drive"],
        to: "/finance/orders",
        toLabel: "My orders",
      };
    }
    const latest = orders[0];
    const ordered = carBySlug(latest.slug);
    const nextStep =
      latest.status === "Reserved"
        ? "Next: paperwork, and a specialist calls within one working day."
        : latest.status === "Paperwork"
          ? "Next: sign and arrange delivery — usually three to five days."
          : "It is out for delivery; you get a two-hour window the day before.";
    return {
      text: ar ? `طلب ${latest.id}: ${ordered ? `${ordered.brand} ${ordered.model}` : "سيارتك"} — الحالة ${latest.status}. ${nextStep}` : `Order ${latest.id}: ${ordered ? `${ordered.brand} ${ordered.model}` : "your car"} — status ${latest.status}. ${nextStep}`,
      cars: ordered ? [ordered] : [],
      chips: ["Delivery details", "Returns policy", "Finance this car"],
      to: "/finance/orders",
      toLabel: "Open my orders",
    };
  }

  /* ---------- saved ---------- */
  if (/saved|shortlist|favourite|favorite|wishlist|محفوظ|قائمة/.test(t)) {
    const cars = ctx.saved.map((s) => carBySlug(s)).filter((c): c is Car => !!c);
    if (!cars.length) {
      return {
        text: ar ? "قائمة الحفظ فارغة. اضغط القلب على أي بطاقة وتظهر هنا." : "Your saved list is empty. Tap the heart on any card and it lands here.",
        cars: [],
        chips: ["Under $40k", "Electric", "Book a test drive"],
        to: "/buy",
        toLabel: "Browse cars",
      };
    }
    return {
      text: ar ? `لديك ${cars.length} محفوظة: ${cars.map((c) => `${c.brand} ${c.model}`).join(", ")}.` : `You have ${cars.length} saved: ${cars.map((c) => `${c.brand} ${c.model}`).join(", ")}.`,
      cars: cars.slice(0, 3),
      chips: ["Compare my shortlist", "Finance the cheapest", "Book a test drive"],
      to: "/saved",
      toLabel: "Open saved",
    };
  }

  /* ---------- facts ---------- */
  if (/delivery|deliver|shipping|تسليم|توصيل/.test(t)) {
    return {
      text: ar ? `التسليم ${money(DELIVERY)} — مجاني داخل 100 كم من دنفر. نقل مغلق، صور قبل وبعد، ونافذة وصول ساعتين تُؤكد في اليوم السابق.` : `Delivery is ${money(DELIVERY)} — free within 100 km of Denver. Covered transport, photos before and after, and a two-hour arrival window confirmed the day before.`,
      cars: [],
      chips: ["Returns policy", "Book a test drive", "Under $40k"],
      to: "/help",
      toLabel: "Help centre",
    };
  }
  if (/return|refund|money back|change my mind|إرجاع|استرجاع/.test(t)) {
    return {
      text: ar ? "سبعة أيام أو 400 كم، أيهما أولاً. نستلم السيارة ون refund كل شيء شامل التسليم؛ يُخصم فقط الضرر خارج الاستخدام المعتاد." : "Seven days or 400 km, whichever comes first. We collect the car and refund everything including delivery; only damage beyond normal use is deducted.",
      cars: [],
      chips: ["Warranty", "Deposit", "Browse cars"],
      to: "/help",
      toLabel: "Help centre",
    };
  }
  if (/warrant|inspection|inspected|check|guarantee|ضمان|فحص/.test(t)) {
    return {
      text: ar ? "كل سيارة تجتاز فحص 140 نقطة — هيكل، فرامل، تعليق، تشخيص واختبار طريق 24 كم — وتغادر مع ضمان ميكانيكي 12 شهرًا. التقرير على كل إعلان." : "Every car passes a 140-point inspection — body, brakes, suspension, diagnostics and a 24 km road test — and leaves with a 12-month mechanical guarantee. The report sits on each listing.",
      cars: [],
      chips: ["Returns policy", "Book a test drive", "Under $40k"],
      to: "/help",
      toLabel: "Help centre",
    };
  }
  if (/deposit|hold the car|reserve it|عربون|حجز/.test(t)) {
    return {
      text: ar ? `عربون ${money(500)} يحجز سيارة 48 ساعة ويُخصم من السعر. قابل للاسترجاع حتى توقيع الأوراق.` : `A ${money(500)} deposit holds a car for 48 hours and comes off the price. Refundable until you sign the paperwork.`,
      cars: [],
      chips: ["Returns policy", "Finance this car", "Browse cars"],
      to: "/finance/orders",
      toLabel: "My orders",
    };
  }
  if (/trade in|trade-in|sell my|sell a car|part exchange|استبدال|بيع/.test(t)) {
    return {
      text: ar ? "نتقيّم في مركز دنفر خلال 20 دقيقة وندفع في نفس اليوم. أدخل السنة والمسافة والحالة في صفحة البيع وستحصل على نطاق فوري قبل أن تأتي. اشترِ منا خلال 30 يومًا ونضيف 500 دولار لقيمة الاستبدال." : "We appraise at the Denver hub in 20 minutes and pay the same day. Enter the year, mileage and condition on the sell page and you'll get an instant range before you drive over. Buy from us within 30 days and we add $500 to the trade-in value.",
      cars: [],
      chips: ["Book a test drive", "Under $40k", "Finance this car"],
      to: "/sell",
      toLabel: "Get an instant estimate",
    };
  }
  if (/open|hours|phone|call|email|contact|address|where are you|ساعات|هاتف|بريد|عنوان|اتصال/.test(t)) {
    return {
      text: ar ? "أيام الأسبوع 08:00–20:00، عطلة نهاية الأسبوع 09:00–17:00 بالتوقيت الجبلي. +1 303 555 0142، hello@veyra.example، 1420 Blake St, Denver." : "Weekdays 08:00–20:00, weekends 09:00–17:00 Mountain time. +1 303 555 0142, hello@veyra.example, 1420 Blake St, Denver.",
      cars: [],
      chips: ["Book a test drive", "Delivery details", "Browse cars"],
      to: "/help",
      toLabel: "Help centre",
    };
  }

  /* ---------- straight listing lookup ---------- */
  const applied = filterWords(filters).filter(
    (word) => !(car && filters.brand && word === filters.brand),
  );
  const hasFilters =
    applied.length > 0 || filters.fast || filters.longRange || filters.cheap || filters.tow;

  if (car && !hasFilters) {
    const q = financeQuote(car);
    return {
      text: ar ? `${car.year} ${car.brand} ${car.model} — ${money(car.price)}، ${car.power} حصان، 0–100 في ${car.zeroTo100} ث، ${car.seats} مقاعد، ${car.fuel.toLowerCase()}. ${car.tagline} حوالي ${money(Math.round(q.pay))} شهريًا على 60 شهرًا بـ 10% دفعة أولى.` : `${car.year} ${car.brand} ${car.model} — ${money(car.price)}, ${car.power} hp, 0–100 in ${car.zeroTo100}s, ${car.seats} seats, ${car.fuel.toLowerCase()}. ${car.tagline} About ${money(Math.round(q.pay))} a month on 60 months with 10% down.`,
      cars: [car],
      chips: ["Finance this car", "Book a test drive", "Compare my shortlist"],
      to: `/car/${car.slug}`,
      toLabel: "Open listing",
    };
  }

  if (
    !hasFilters &&
    !car &&
    !/car|cars|show|browse|options|list|stock|inventory|recommend|suggest|deal|buy|سيارة|سيارات|عرض|تصفح/.test(t)
  ) {
    return {
      text: ar ? 'أستطيع المساعدة في المعرض، المدفوعات، الاستبدال والحجوزات. جرّب "كهرباء تحت 45,000"، "سبعة مقاعد" أو "احجز Lumen E7 غدًا في 10:30".' : 'I can help with the inventory, payments, trade-ins and bookings. Try "electric under $45,000", "seven seats" or "book the Lumen E7 tomorrow at 10:30".',
      cars: [],
      chips: ["Electric under $45k", "Cheapest car", "Book a test drive"],
    };
  }

  let pool = applyFilters(filters);
  if (!pool.length && filters.budget) {
    const relaxed = applyFilters({ ...filters, budget: null });
    const nearest = relaxed.slice(0, 2);
    return {
      text: ar ? `لا شيء تحت ${money(filters.budget)} يطابق ذلك. الأقرب فوقه: ${nearest.map((c) => `${c.brand} ${c.model} بـ ${money(c.price)}`).join(", ")}.` : `Nothing under ${money(filters.budget)} matches that. The nearest above it: ${nearest.map((c) => `${c.brand} ${c.model} at ${money(c.price)}`).join(", ")}.`,
      cars: nearest,
      chips: ["Show the cheapest", "Electric", "Book a test drive"],
      to: "/buy",
      toLabel: "Browse inventory",
    };
  }
  if (!pool.length) {
    return {
      text: ar ? "لا سيارة تطابق كل ذلك. أخبرني أي متطلب أهم — ميزانية، مقاعد، أو وقود — وسأوسع البحث." : "No car matches all of that. Tell me which requirement matters most — budget, seats or fuel — and I'll widen the search.",
      cars: [...CARS].sort((a, b) => a.price - b.price).slice(0, 3),
      chips: ["Under $40k", "Electric", "Seven seats"],
      to: "/buy",
      toLabel: "Browse inventory",
    };
  }

  if (pool.length === 1) {
    const only = pool[0];
    const quote = financeQuote(only);
    return {
      text: ar ? `${only.year} ${only.brand} ${only.model} هي الوحيدة التي تناسب: ${money(only.price)}، ${only.power} حصان، 0–100 في ${only.zeroTo100} ث، ${only.seats} مقاعد، ${only.fuel.toLowerCase()}. ${only.tagline} حوالي ${money(Math.round(quote.pay))} شهريًا على 60 شهرًا بـ 10% دفعة أولى.` : `${only.year} ${only.brand} ${only.model} is the only one that fits: ${money(only.price)}, ${only.power} hp, 0–100 in ${only.zeroTo100}s, ${only.seats} seats, ${only.fuel.toLowerCase()}. ${only.tagline} Around ${money(Math.round(quote.pay))} a month over 60 months with 10% down.`,
      cars: [only],
      chips: ["Finance this car", "Book a test drive", "Compare my shortlist"],
      to: `/car/${only.slug}`,
      toLabel: "Open listing",
    };
  }

  const picks = pool.slice(0, 3);
  const lead = picks[0];
  const intro = applied.length
    ? ar
      ? `${pool.length} سيارة لـ ${listSay(applied)}.`
      : `${pool.length} car${pool.length === 1 ? "" : "s"} for ${listSay(applied)}.`
    : ar
      ? `${pool.length} سيارة تستحق النظر.`
      : `${pool.length} car${pool.length === 1 ? "" : "s"} worth a look.`;
  const detail =
    picks.length > 1
      ? ar
        ? ` ${lead.brand} ${lead.model} هو الاختيار بـ ${money(lead.price)}; أيضًا: ${picks.slice(1).map((c) => `${c.brand} ${c.model}`).join(", ")}.`
        : ` The ${lead.brand} ${lead.model} is the pick at ${money(lead.price)}; also here: ${picks.slice(1).map((c) => `${c.brand} ${c.model}`).join(", ")}.`
      : ar
        ? ` ${lead.brand} ${lead.model} بـ ${money(lead.price)} — ${lead.tagline}`
        : ` The ${lead.brand} ${lead.model} at ${money(lead.price)} — ${lead.tagline}`;

  const link = new URLSearchParams();
  if (filters.fuel) link.set("fuel", filters.fuel.toLowerCase());
  if (filters.budget) link.set("max", String(filters.budget));
  if (filters.body) link.set("body", filters.body);
  const query = link.toString();

  return {
    text: `${intro}${detail}`,
    cars: picks,
    chips: ["Compare these", `Finance the ${lead.model}`, "Book a test drive"],
    to: query ? `/buy?${query}` : "/buy",
    toLabel: "Open in inventory",
  };
}
