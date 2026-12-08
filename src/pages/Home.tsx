import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CARS, FEATURED } from "../data/cars";
import CarArt from "../components/CarArt";
import CarCard from "../components/CarCard";
import { money } from "../lib/format";
import { useStore } from "../store";
import { useI18n } from "../lib/i18n";
import type { Car } from "../types";

const PROMPTS_EN = [
  "A quiet electric car under $45,000 with long range",
  "Something fun with a manual gearbox",
  "A seven-seat SUV that can tow",
  "A reliable first car under $10,000",
];

const PROMPTS_AR = [
  "سيارة كهربائية هادئة بأقل من 45,000 دولار ومدى طويل",
  "سيارة ممتعة بناقل حركة يدوي",
  "سيارة SUV بسبعة مقاعد وقدرة سحب",
  "سيارة أولى موثوقة بأقل من 10,000 دولار",
];

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const normalizeDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));

const parseBudget = (q: string): number | null => {
  const text = normalizeDigits(q);
  const withK = text.match(/(\d{1,3}(?:[.,]\d+)?)\s*k\b/i);
  if (withK) return Math.round(parseFloat(withK[1].replace(",", ".")) * 1000);
  const plain = text.match(/\$\s?([\d,]{3,})/);
  if (plain) return parseInt(plain[1].replace(/,/g, ""), 10);
  const bare = text.match(/(\d{2},\d{3})/);
  if (bare) return parseInt(bare[1].replace(/,/g, ""), 10);
  return null;
};

const interpret = (q: string, lang: "en" | "ar"): { cars: Car[]; answer: string } => {
  const t = normalizeDigits(q).toLowerCase();
  const budget = parseBudget(t);
  const wants = {
    electric: /electric|\bev\b|charge|كهرب|شحن/.test(t),
    manual: /manual|gearbox|three pedal|stick|يدوي|عادي|قير عادي/.test(t),
    seven: /seven|7 seat|family|kids|سبع|7 مقاعد|عائل|أطفال|اطفال/.test(t),
    tow: /tow|trailer|boat|camper|سحب|مقطورة|قارب/.test(t),
    suv: /\bsuv|crossover|offroad|off-road|دفع رباعي|اس يو في|كروس/.test(t),
    convertible: /convertible|cabriolet|roof down|مكشوف|سقف مفتوح/.test(t),
    pickup: /pickup|truck|bed|بيك اب|شاحنة|صندوق/.test(t),
    fast: /fun|fast|quick|sport|performance|track|رياض|سريع|قوي|أداء/.test(t),
    cheap: /cheap|budget|first car|affordable|under|رخيص|اقتصادي|أول سيارة|اول سيارة/.test(t),
    long: /long range|range|quiet|comfy|comfortable|مدى|هادئ|مريح/.test(t),
  };
  const ar = lang === "ar";

  let pool = CARS.filter((c) => !budget || c.price <= budget);
  if (wants.electric) pool = pool.filter((c) => c.fuel === "Electric");
  if (wants.manual) pool = pool.filter((c) => /manual/i.test(c.gearbox));
  if (wants.seven) pool = pool.filter((c) => c.seats >= 7);
  if (wants.tow) pool = pool.filter((c) => c.seats >= 5 && c.power > 300);
  if (wants.suv) pool = pool.filter((c) => c.body === "SUV");
  if (wants.convertible) pool = pool.filter((c) => c.body === "Convertible");
  if (wants.pickup) pool = pool.filter((c) => c.body === "Pickup");
  if (wants.fast) pool = pool.filter((c) => c.zeroTo100 <= 7);
  if (wants.long) pool = pool.filter((c) => (c.range ?? 0) > 400 || c.fuel !== "Electric");

  pool = [...pool].sort((a, b) => a.price - b.price);
  const picks = pool.slice(0, 2);

  if (picks.length === 0) {
    return {
      cars: [],
      answer: ar
        ? "لا توجد سيارة في المخزون الحالي تطابق كل هذه الشروط. وسّع الميزانية أو احذف شرطًا واحدًا وسأبحث مرة أخرى."
        : "Nothing in the current inventory fits all of that. Widen the budget or drop one requirement and I will look again.",
    };
  }

  const reasons: string[] = [];
  if (budget) reasons.push(ar ? `بأقل من ${money(budget)}` : `under ${money(budget)}`);
  if (wants.electric) reasons.push(ar ? "كهربائية" : "electric");
  if (wants.manual) reasons.push(ar ? "ناقل يدوي" : "a manual");
  if (wants.seven) reasons.push(ar ? "سبعة مقاعد" : "seven seats");
  if (wants.suv) reasons.push(ar ? "دفع رباعي" : "an SUV");
  if (wants.convertible) reasons.push(ar ? "سقف مكشوف" : "the roof down");
  if (wants.pickup) reasons.push(ar ? "صندوق بيك أب" : "a pickup bed");

  const label = ar
    ? picks.length === 1
      ? "سيارة واحدة تناسب"
      : "سيارتان تناسبان"
    : picks.length === 1
      ? "One car fits"
      : "Two cars fit";
  const answer = ar
    ? `${label}${reasons.length ? " — " + reasons.join("، ") : ""}. ${
        picks.length > 2 ? "أقرب سيارتين في الأسفل." : "كلتاهما في الأسفل."
      }`
    : `${label}${reasons.length ? " — " + reasons.join(", ") : ""}. ${
        picks.length > 2 ? "The closest two are below." : "Both are below."
      }`;
  return { cars: picks.slice(0, 2), answer };
};

export default function Home() {
  const [stage, setStage] = useState(0);
  const featured = FEATURED.map((s) => CARS.find((c) => c.slug === s)!).filter(Boolean);
  const hero = featured[stage];
  const { saved } = useStore();
  const { t, lang } = useI18n();
  const prompts = lang === "ar" ? PROMPTS_AR : PROMPTS_EN;

  const [query, setQuery] = useState(prompts[0]);
  const [asked, setAsked] = useState(prompts[0]);
  const result = useMemo(() => interpret(asked, lang), [asked, lang]);

  const spotlight = CARS.find((c) => c.slug === "vantis-gt-r")!;
  const carName = (c: Car) => `${c.year} ${c.brand} ${c.model}`;

  return (
    <div className="page home">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="dot-live" />{" "}
            {t(
              `${CARS.length} cars in Denver · new stock weekly`,
              `${CARS.length} سيارة في دنفر · مخزون جديد كل أسبوع`,
            )}
          </p>
          <h1 className="display">
            {t("Find your best", "اعثر على أفضل")}
            <br />
            <em>{t("dream car", "سيارة أحلامك")}</em>
          </h1>
          <p className="hero-sub">
            {t(
              "Every car inspected at 140 points, priced in the open, and delivered to your door. No haggling, no surprise fees, no fluorescent lighting.",
              "كل سيارة تمر بفحص من 140 نقطة، بسعر معلن، وتُسلَّم إلى بابك. بلا مساومة، بلا رسوم مفاجئة، وبلا صالات عرض خانقة.",
            )}
          </p>

          <div className="brand-row">
            {Array.from(new Set(CARS.map((c) => c.brand))).map((b) => (
              <Link className="brand-chip" to={`/buy?brand=${b}`} key={b}>
                {b}
              </Link>
            ))}
          </div>

          <div className="hero-actions">
            <Link className="btn btn-primary" to="/buy">
              {t("Browse all cars", "تصفّح كل السيارات")}
              <span aria-hidden="true">{lang === "ar" ? "←" : "→"}</span>
            </Link>
            <Link className="btn btn-ghost" to="/finance/calculator">
              {t("Work out a payment", "احسب القسط")}
            </Link>
          </div>

          <ul className="hero-proof">
            <li>
              <strong>140</strong>
              <span>{t("point inspection", "نقطة فحص")}</span>
            </li>
            <li>
              <strong>{t("7 days", "7 أيام")}</strong>
              <span>{t("money back", "استرجاع كامل")}</span>
            </li>
            <li>
              <strong>4.9%</strong>
              <span>{t("APR from", "فائدة من")}</span>
            </li>
          </ul>
        </div>

        <div className="hero-stage">
          <div className="stage-head">
            <span className="badge new">{t("Just arrived", "وصلت للتو")}</span>
            <div className="stage-tabs">
              {featured.map((c, i) => (
                <button
                  key={c.slug}
                  type="button"
                  className={i === stage ? "on" : ""}
                  onClick={() => setStage(i)}
                  aria-label={t(`Show ${c.brand} ${c.model}`, `اعرض ${c.brand} ${c.model}`)}
                >
                  {c.brand[0]}
                </button>
              ))}
            </div>
          </div>
          <Link to={`/car/${hero.slug}`} className="stage-art">
            <CarArt
              key={hero.slug}
              id={`hero-${hero.slug}`}
              slug={hero.slug}
              alt={carName(hero)}
              body={hero.body}
              paint={hero.paint}
              ink={hero.ink}
              className="art hero-art"
            />
          </Link>
          <div className="stage-info">
            <div>
              <p className="mono muted">{hero.stock}</p>
              <h2>{carName(hero)}</h2>
              <p className="muted">
                {hero.engine} ({hero.power} hp) · {hero.gearbox} · {hero.drive}
              </p>
            </div>
            <div className="stage-price">
              <strong>{money(hero.price)}</strong>
              <Link to={`/car/${hero.slug}`}>{t("View car", "عرض السيارة")} →</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="rail-section">
        <div className="section-head">
          <div>
            <h2 className="section-title">{t("Picked for this week", "اختيارات هذا الأسبوع")}</h2>
            <p className="section-sub">
              {t(
                "Three cars our team would happily drive home.",
                "ثلاث سيارات يقودها فريقنا إلى بيته بكل سرور.",
              )}
            </p>
          </div>
          <Link className="link-more" to="/buy">
            {t(`See all ${CARS.length} cars`, `شاهد كل ${CARS.length} سيارة`)} →
          </Link>
        </div>
        <div className="rail">
          {featured.map((c) => (
            <CarCard key={c.slug} car={c} />
          ))}
        </div>
      </section>

      <section className="ai">
        <div className="ai-head">
          <p className="eyebrow">{t("AI assistance", "مساعدة ذكية")}</p>
          <h2 className="section-title">{t("Search your desired car", "ابحث عن سيارتك المطلوبة")}</h2>
          <p className="section-sub">
            {t(
              "Say it the way you would say it to a friend. The assistant reads the inventory, not the marketing copy.",
              "قلها كما تقولها لصديق. المساعد يقرأ المخزون الحقيقي، لا النصوص الترويجية.",
            )}
          </p>
        </div>

        <form
          className="ai-form"
          onSubmit={(e) => {
            e.preventDefault();
            setAsked(query);
          }}
        >
          <span className="ai-spark" aria-hidden="true">
            ✦
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t("Describe the car you want", "صِف السيارة التي تريدها")}
            placeholder={t(
              "A quiet electric car under $45,000…",
              "سيارة كهربائية هادئة بأقل من 45,000 دولار…",
            )}
          />
          <button className="btn btn-primary" type="submit">
            {t("Ask", "اسأل")}
          </button>
        </form>

        <div className="ai-suggest">
          <span className="muted small">{t("Try asking", "جرّب أن تسأل")}</span>
          {prompts.slice(1).map((p) => (
            <button
              key={p}
              type="button"
              className="chip"
              onClick={() => {
                setQuery(p);
                setAsked(p);
              }}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="ai-answer">
          <p>{result.answer}</p>
          <div className="ai-results">
            {result.cars.map((c) => (
              <Link to={`/car/${c.slug}`} className="mini-card" key={c.slug}>
                <CarArt
                  id={`ai-${c.slug}`}
                  slug={c.slug}
                  alt={carName(c)}
                  body={c.body}
                  paint={c.paint}
                  ink={c.ink}
                  className="art mini-art"
                />
                <div>
                  <p className="mini-name">{carName(c)}</p>
                  <p className="muted small">
                    {c.engine} · {c.gearbox}
                  </p>
                </div>
                <strong>{money(c.price)}</strong>
              </Link>
            ))}
            {result.cars.length === 0 && (
              <Link className="btn btn-ghost" to="/buy">
                {t("Browse the inventory instead", "تصفّح المعرض بدلًا من ذلك")}
              </Link>
            )}
          </div>
          <p className="ai-foot">
            {t(
              `Saved ${saved.length} cars · the assistant never sees your payment details.`,
              `${saved.length} سيارة محفوظة · المساعد لا يرى بيانات دفعك أبدًا.`,
            )}
          </p>
        </div>
      </section>

      <section className="spotlight">
        <div className="spot-art">
          <CarArt
            id={`spot-${spotlight.slug}`}
            slug={spotlight.slug}
            alt={carName(spotlight)}
            body={spotlight.body}
            paint={spotlight.paint}
            ink={spotlight.ink}
            className="art"
          />
          <div className="spot-badge">
            <span className="mono">{t("On the road", "السعر على الطريق")}</span>
            <strong>{money(spotlight.price + 1000)}</strong>
          </div>
        </div>
        <div className="spot-copy">
          <p className="eyebrow">{t("This week's pick", "اختيار هذا الأسبوع")}</p>
          <h2 className="section-title">
            {spotlight.brand} {spotlight.model}
          </h2>
          <p className="spot-tagline">{spotlight.tagline}</p>
          <p className="muted">{spotlight.description}</p>

          <div className="spot-specs">
            <div>
              <span className="muted small">{t("Power", "القوة")}</span>
              <strong>{spotlight.power} hp</strong>
            </div>
            <div>
              <span className="muted small">{t("0–100 km/h", "من 0 إلى 100 كم/س")}</span>
              <strong>{spotlight.zeroTo100} s</strong>
            </div>
            <div>
              <span className="muted small">{t("Mileage", "المسافة المقطوعة")}</span>
              <strong>{spotlight.mileage} km</strong>
            </div>
          </div>

          <div className="spot-price">
            <div>
              <span className="muted small">{t("Price", "السعر")}</span>
              <strong>{money(spotlight.price)}</strong>
            </div>
            <div>
              <span className="muted small">{t("From, 60 months", "من، 60 شهرًا")}</span>
              <strong>{money(996.81, true)}/mo</strong>
            </div>
          </div>

          <Link className="btn btn-primary" to={`/car/${spotlight.slug}`}>
            {t("Take a closer look", "ألقِ نظرة أقرب")}
          </Link>
        </div>
      </section>

      <section className="steps">
        <div className="section-head">
          <div>
            <h2 className="section-title">
              {t("Buying a car, minus the theatre", "شراء سيارة، بلا مسرحيات")}
            </h2>
            <p className="section-sub">
              {t(
                "Three steps. No back room, no four-square worksheet.",
                "ثلاث خطوات. بلا غرف خلفية ولا أوراق تفاوض.",
              )}
            </p>
          </div>
        </div>
        <ol className="step-grid">
          {[
            {
              n: "01",
              t: t("Pick it online", "اخترها أونلاين"),
              d: t(
                "Filter by what matters, compare up to three cars side by side, and see the real on-the-road price before you talk to anyone.",
                "فلتر حسب ما يهمك، وقارن حتى ثلاث سيارات جنبًا إلى جنب، وشاهد السعر الحقيقي قبل أن تتحدث إلى أي شخص.",
              ),
            },
            {
              n: "02",
              t: t("Drive it", "قُدها"),
              d: t(
                "Book a 45-minute test drive at the Denver hub. No deposit, no salesperson following you round the block.",
                "احجز تجربة قيادة 45 دقيقة في مركز دنفر. بلا عربون، وبلا مندوب يتبعك حول الحي.",
              ),
            },
            {
              n: "03",
              t: t("Take it home", "خذها إلى بيتك"),
              d: t(
                "Reserve for $500, sign online, and we deliver on a covered truck with a 7-day money-back window.",
                "احجز بـ 500 دولار، ووقّع أونلاين، ونوصلها بشاحنة مغلقة مع ضمان استرجاع 7 أيام.",
              ),
            },
          ].map((s) => (
            <li key={s.n}>
              <span className="step-n mono">{s.n}</span>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="pro-band">
        <div>
          <p className="eyebrow">Veyra Pro</p>
          <h2 className="section-title">{t("Watch the market while you decide.", "راقب السوق بينما تقرر.")}</h2>
          <p className="section-sub">
            {t(
              "Price alerts, full history reports and unlimited lender offers for $9 a month. Cancel whenever the car is in your driveway.",
              "تنبيهات أسعار، وتقارير تاريخ كاملة، وعروض ممولين غير محدودة مقابل 9 دولارات شهريًا. ألغِ متى وصلت السيارة إلى بيتك.",
            )}
          </p>
        </div>
        <Link className="btn btn-light" to="/pro">
          {t("See what Pro includes", "اعرف ما يشمله Pro")}
        </Link>
      </section>
    </div>
  );
}
