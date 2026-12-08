import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CARS, carBySlug, DELIVERY } from "../data/cars";
import CarArt from "../components/CarArt";
import DealerCarPage from "./DealerCarPage";
import CarCard from "../components/CarCard";
import { Sparkline } from "../components/Charts";
import { money, km, shortDate } from "../lib/format";
import { monthlyPayment } from "../lib/finance";
import { useStore } from "../store";
import { bodyName, conditionName, fuelName, useI18n } from "../lib/i18n";

const DOWN = 13000;
const APR = 4.9;
const TERM = 60;

export default function CarDetail() {
  const { slug = "" } = useParams();
  const car = carBySlug(slug);
  const {
    isSaved,
    toggleSaved,
    inCompare,
    toggleCompare,
    bookDrive,
    reserve,
    notify,
    prefs,
    orders,
  } = useStore();
  const { t, lang } = useI18n();
  const [booking, setBooking] = useState(false);
  const [date, setDate] = useState(
    new Date(Date.now() + 4 * 864e5).toISOString().slice(0, 10),
  );
  const [slot, setSlot] = useState("10:30");

  if (!car && slug.startsWith("car_")) {
    return <DealerCarPage />;
  }

  if (!car) {
    return (
      <div className="page notfound">
        <h1 className="display-sm">
          {t("That car has found a home.", "هذه السيارة وجدت بيتًا.")}
        </h1>
        <p className="muted">
          {t(
            `The listing you followed is no longer in the inventory. There are ${CARS.length} others waiting.`,
            `الإعلان الذي تبعته لم يعد في المخزون. هناك ${CARS.length} سيارة أخرى تنتظر.`,
          )}
        </p>
        <Link className="btn btn-primary" to="/buy">
          {t("Back to inventory", "العودة إلى المعرض")}
        </Link>
      </div>
    );
  }

  const onRoad = car.price + DELIVERY;
  const monthly = monthlyPayment(onRoad - DOWN, APR, TERM);
  const similar = CARS.filter((c) => c.slug !== car.slug && c.body === car.body).slice(0, 3);
  const fallback = CARS.filter((c) => c.slug !== car.slug && c.brand === car.brand).slice(0, 3);
  const related = (similar.length ? similar : fallback.length ? fallback : CARS.slice(2, 5)).slice(
    0,
    3,
  );

  const saved = isSaved(car.slug);
  const compared = inCompare(car.slug);
  const alreadyReserved = orders.some((o) => o.slug === car.slug);

  const months =
    lang === "ar"
      ? ["يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر"]
      : ["Jun", "Jul", "Aug", "Sep", "Oct", "Nov"];

  return (
    <div className="page detail">
      <nav className="crumbs" aria-label={t("Breadcrumb", "مسار التنقل")}>
        <Link to="/buy">{t("Inventory", "المعرض")}</Link>
        <span>/</span>
        <Link to={`/buy?brand=${car.brand}`}>{car.brand}</Link>
        <span>/</span>
        <em>{car.model}</em>
      </nav>

      <header className="detail-head">
        <div>
          <h1 className="display-sm">
            {car.brand} {car.model}
          </h1>
          <p className="detail-meta">
            {car.year} · {bodyName(car.body, lang)} · {fuelName(car.fuel, lang)} · {car.color} ·{" "}
            {t("stock", "مخزون")} {car.stock}
          </p>
        </div>
        <div className="detail-actions">
          <button
            type="button"
            className={`btn btn-ghost ${saved ? "is-on" : ""}`}
            onClick={() => {
              toggleSaved(car.slug);
              notify(
                saved
                  ? t("Removed from saved", "أُزيلت من المحفوظة")
                  : t("Saved to your list", "أُضيفت إلى قائمتك"),
              );
            }}
          >
            {saved ? t("♥ Saved", "♥ محفوظة") : t("♡ Save", "♡ احفظ")}
          </button>
          <button
            type="button"
            className={`btn btn-ghost ${compared ? "is-on" : ""}`}
            onClick={() => toggleCompare(car.slug)}
          >
            {compared ? t("In comparison", "في المقارنة") : t("Compare", "قارن")}
          </button>
        </div>
      </header>

      <div className="detail-layout">
        <div className="detail-main">
          <div className="stage">
            <div className="stage-top">
              <span className={`badge ${car.condition === "New" ? "new" : "used"}`}>
                {conditionName(car.condition, lang)}
              </span>
              <span className="muted small mono">
                {t(
                  `${car.views.toLocaleString()} views this week`,
                  `${car.views.toLocaleString()} مشاهدة هذا الأسبوع`,
                )}
              </span>
            </div>
            <CarArt
              id={`detail-${car.slug}`}
              slug={car.slug}
              alt={`${car.year} ${car.brand} ${car.model}`}
              body={car.body}
              paint={car.paint}
              ink={car.ink}
              className="art detail-art"
            />
            <div className="paint-row">
              <span className="swatch" style={{ background: car.paint }} />
              <strong>{car.color}</strong>
              <span className="muted small">
                · {t("metallic finish", "طلاء معدني")} · {car.doors} {t("doors", "أبواب")}
              </span>
            </div>
          </div>

          <p className="detail-tagline">{car.tagline}</p>
          <p className="detail-desc">{car.description}</p>

          <section className="panel">
            <div className="panel-head">
              <h2>{t("Specifications", "المواصفات")}</h2>
              <span className="muted small mono">
                {car.engine} · {car.gearbox} · {car.drive}
              </span>
            </div>
            <dl className="spec-grid">
              {[
                [t("Power", "القوة"), `${car.power} hp`],
                [t("Torque", "العزم"), `${car.torque} Nm`],
                [t("0–100 km/h", "من 0 إلى 100 كم/س"), `${car.zeroTo100} s`],
                [t("Top speed", "السرعة القصوى"), `${car.topSpeed} km/h`],
                [
                  car.fuel === "Electric" ? t("Range", "المدى") : t("Economy", "الاستهلاك"),
                  car.range ? `${car.range} km` : car.economy,
                ],
                [t("Mileage", "المسافة"), km(car.mileage, prefs.units)],
                [t("Gearbox", "ناقل الحركة"), car.gearbox],
                [t("Drive", "الدفع"), car.drive],
                [t("Seats", "المقاعد"), `${car.seats}`],
                [t("Doors", "الأبواب"), `${car.doors}`],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>{t("Price over 26 weeks", "السعر خلال 26 أسبوعًا")}</h2>
              <span className="muted small">
                {car.priceDrop
                  ? t(
                      `Down ${money(car.priceDrop)} since listing`,
                      `انخفض ${money(car.priceDrop)} منذ الإدراج`,
                    )
                  : t("Steady since it was listed", "مستقر منذ الإدراج")}
              </span>
            </div>
            <div className="chart-wrap">
              <Sparkline values={car.history} labels={months} />
            </div>
            <p className="muted small">
              {t(
                "Asking price, not a valuation. We lower the price when the market does, and you see every change.",
                "السعر المطلوب، وليس تقييمًا. نخفّض السعر عندما يفعل السوق، وترى كل تغيير.",
              )}
            </p>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>{car.dealer.name}</h2>
              <span className="rating">★ {car.dealer.rating}</span>
            </div>
            <div className="dealer-grid">
              <div>
                <span className="muted small">{t("Location", "الموقع")}</span>
                <strong>{car.dealer.city}</strong>
              </div>
              <div>
                <span className="muted small">{t("Listed", "أُدرجت")}</span>
                <strong>
                  {t(`${car.listedDays} days ago`, `قبل ${car.listedDays} يومًا`)}
                </strong>
              </div>
              <div>
                <span className="muted small">{t("Marque", "الماركة")}</span>
                <strong>{car.brand}</strong>
              </div>
              <div>
                <span className="muted small">{t("History", "التاريخ")}</span>
                <strong>
                  {car.condition === "New"
                    ? t("Delivery miles only", "مسافة التسليم فقط")
                    : t("Checked, no write-offs", "مفحوصة، بلا إصلاحات هيكلية")}
                </strong>
              </div>
            </div>
            <ul className="checks">
              {car.highlights.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="detail-side">
          <div className="price-box">
            <div className="price-row">
              <span>{t("Price", "السعر")}</span>
              <strong>{money(car.price)}</strong>
            </div>
            <div className="price-row">
              <span>{t("Delivery and prep", "التسليم والتجهيز")}</span>
              <strong>{money(DELIVERY)}</strong>
            </div>
            <div className="price-row total">
              <span>{t("On the road", "على الطريق")}</span>
              <strong>{money(onRoad)}</strong>
            </div>
            <div className="price-monthly">
              <span className="muted small">{t("From", "من")}</span>
              <strong>{money(monthly, true)}/mo</strong>
              <p className="muted small">
                {t(
                  `${TERM} months, ${money(DOWN)} down, ${APR}% APR from Veyera Finance.`,
                  `${TERM} شهرًا، دفعة أولى ${money(DOWN)}، فائدة ${APR}% من فييرا للتمويل.`,
                )}{" "}
                <Link to={`/finance/calculator?car=${car.slug}`}>
                  {t("Change the plan", "غيّر الخطة")}
                </Link>
              </p>
            </div>

            <button
              type="button"
              className="btn btn-primary full"
              disabled={alreadyReserved}
              onClick={() => {
                if (alreadyReserved) return;
                reserve({
                  slug: car.slug,
                  deposit: 500,
                  monthly,
                  months: TERM,
                  apr: APR,
                  down: DOWN,
                });
                notify(
                  t(
                    "Reserved for $500 — find it under My orders",
                    "محجوزة بـ 500 دولار — تجدها في طلباتي",
                  ),
                );
              }}
            >
              {alreadyReserved
                ? t("Already reserved", "محجوزة بالفعل")
                : t("Reserve for $500", "احجز بـ 500 دولار")}
            </button>
            <button
              type="button"
              className="btn btn-ghost full"
              onClick={() => setBooking((b) => !b)}
            >
              {booking ? t("Close booking", "إغلاق الحجز") : t("Book a test drive", "احجز تجربة قيادة")}
            </button>

            {booking && (
              <form
                className="booking"
                onSubmit={(e) => {
                  e.preventDefault();
                  bookDrive(car.slug, date, slot);
                  setBooking(false);
                  notify(
                    t(
                      `Test drive booked for ${shortDate(date)} at ${slot}`,
                      `تم حجز تجربة القيادة في ${shortDate(date)} الساعة ${slot}`,
                    ),
                  );
                }}
              >
                <label>
                  <span className="muted small">{t("Date", "التاريخ")}</span>
                  <input
                    type="date"
                    value={date}
                    min={new Date().toISOString().slice(0, 10)}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </label>
                <label>
                  <span className="muted small">{t("Time", "الوقت")}</span>
                  <select value={slot} onChange={(e) => setSlot(e.target.value)}>
                    {["09:00", "10:30", "12:00", "14:00", "15:30", "17:00"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <button className="btn btn-primary full" type="submit">
                  {t("Confirm 45-minute drive", "أكّد تجربة 45 دقيقة")}
                </button>
              </form>
            )}

            <p className="price-note">
              {t(
                "140-point checked · 7-day money back · free delivery within 100 km",
                "فحص 140 نقطة · استرجاع خلال 7 أيام · توصيل مجاني داخل 100 كم",
              )}
            </p>
          </div>

          <div className="side-card">
            <h3>{t("Payments at a glance", "الأقساط في لمحة")}</h3>
            <div className="mini-rows">
              {[
                [t("$8k down", "8 آلاف $ مقدمًا"), monthlyPayment(onRoad - 8000, APR, TERM)],
                [t("$13k down", "13 ألف $ مقدمًا"), monthlyPayment(onRoad - 13000, APR, TERM)],
                [t("$20k down", "20 ألف $ مقدمًا"), monthlyPayment(onRoad - 20000, APR, TERM)],
              ].map(([label, val]) => (
                <div key={label as string}>
                  <span>{label}</span>
                  <strong>{money(val as number, true)}/mo</strong>
                </div>
              ))}
            </div>
            <Link className="link-more" to={`/finance/offers?car=${car.slug}`}>
              {t("Compare lenders", "قارن الممولين")} →
            </Link>
          </div>

          <div className="side-card warn">
            <h3>{t("Indicative only", "للاسترشاد فقط")}</h3>
            <p className="muted small">
              {t(
                `Figures assume a ${APR}% APR over ${TERM} months and are not an offer of credit. Your rate depends on the lender and the term.`,
                `الأرقام تفترض فائدة ${APR}% على ${TERM} شهرًا وليست عرض تمويل. سعرك يعتمد على الممول والمدة.`,
              )}
            </p>
          </div>
        </aside>
      </div>

      <section className="rail-section">
        <div className="section-head">
          <div>
            <h2 className="section-title">{t("Similar cars", "سيارات مشابهة")}</h2>
            <p className="section-sub">
              {t("Same shape, different answer.", "نفس الشكل، إجابة مختلفة.")}
            </p>
          </div>
          <Link className="link-more" to="/buy">
            {t("All cars", "كل السيارات")} →
          </Link>
        </div>
        <div className="rail">
          {related.map((c) => (
            <CarCard key={c.slug} car={c} />
          ))}
        </div>
      </section>
    </div>
  );
}
