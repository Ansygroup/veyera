import { useEffect, useState, type CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ApiError,
  dealerApi,
  fmtKm,
  fmtPrice,
  waLink,
  type Dealer,
  type DealerCar,
} from "../lib/dealerApi";
import { bodyName, fuelName, gearboxName, useI18n } from "../lib/i18n";
import { statusLabel } from "../lib/carStatus";
import { carConditionLabel } from "../lib/carCondition";
import { hasBothLanguages } from "../lib/dealerApi";

export default function DealerCarPage() {
  const { id, slug } = useParams();
  const carId = id || slug || "";
  const { t, lang, toggle, applyDefault } = useI18n();
  const [car, setCar] = useState<DealerCar | null>(null);
  const [dealer, setDealer] = useState<Dealer | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [active, setActive] = useState(0);
  const [leadOpen, setLeadOpen] = useState(false);
  const [leadName, setLeadName] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadMsg, setLeadMsg] = useState("");
  const [leadBusy, setLeadBusy] = useState(false);
  const [leadDone, setLeadDone] = useState(false);
  const [leadError, setLeadError] = useState("");

  useEffect(() => {
    let alive = true;
    dealerApi
      .publicCar(carId)
      .then(({ car: c, dealer: d }) => {
        if (!alive) return;
        setCar(c);
        setDealer(d);
        applyDefault(d.default_lang === "ar" ? "ar" : "en");
        setState("ready");
        document.title = `${c.year} ${c.make} ${c.model} — ${d.name}`;
      })
      .catch(() => alive && setState("missing"));
    return () => {
      alive = false;
    };
  }, [carId]);

  if (state === "loading") {
    return (
      <div className="page">
        <p className="muted">{t("Loading the car…", "بجيب العربية…")}</p>
      </div>
    );
  }

  if (state === "missing" || !car || !dealer) {
    return (
      <div className="page notfound">
        <h1 className="display-sm">{t("This car is not listed.", "العربية دي مش موجودة.")}</h1>
        <p className="muted">
          {t("It may have been sold or removed by the showroom.", "يمكن اتباعت أو المعرض شالها.")}
        </p>
        <Link className="btn btn-primary" to="/buy">
          {t("Browse the inventory", "شوف المعرض")}
        </Link>
      </div>
    );
  }

  const submitLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadBusy(true);
    setLeadError("");
    try {
      await dealerApi.sendLead({ car_id: car.id, name: leadName, phone: leadPhone, message: leadMsg });
      setLeadDone(true);
    } catch (err) {
      setLeadError(err instanceof ApiError ? err.message : t("Could not send. Try again.", "مش قادر أبعت. جرب تاني."));
    } finally {
      setLeadBusy(false);
    }
  };

  const title = `${car.year} ${car.make} ${car.model}`;
  const wa = waLink(
    dealer.whatsapp || dealer.phone,
    t(
      `Hello ${dealer.name}, I would like to book a viewing for the ${title} (${fmtPrice(car.price, dealer.currency)}) that I saw on Veyera.`,
      `أهلاً ${dealer.name}، عايز أحجز معاينة لـ ${title} (${fmtPrice(car.price, dealer.currency)}) اللي شفتها على فييرا.`,
    ),
  );

  return (
    <div
      className="page detail dealer-detail showroom-accent"
      style={dealer.brand_color ? ({ "--accent": dealer.brand_color } as CSSProperties) : undefined}
    >
      <nav className="crumbs" aria-label={t("Breadcrumb", "مسار التنقل")}>
        <Link to={`/d/${dealer.slug}`}>{dealer.name}</Link>
        <span>/</span>
        <em>{car.model}</em>
      </nav>

      <header className="detail-head">
        <div>
          <h1 className="display-sm">
            <bdi dir="ltr">{title}</bdi>
          </h1>
          <p className="detail-meta">
            <bdi>{fmtPrice(car.price, dealer.currency)}</bdi> · <bdi>{fmtKm(car.mileage)}</bdi>
            {car.fuel ? ` · ${fuelName(car.fuel, lang)}` : ""}
            {car.gearbox ? ` · ${gearboxName(car.gearbox, lang)}` : ""}
            {car.car_condition ? ` · ${carConditionLabel(car.car_condition, lang)}` : ""}
            {car.color ? ` · ${car.color}` : ""}
          </p>
        </div>
        <div className="detail-actions">
          {hasBothLanguages(dealer) ? (
            <button
              type="button"
              className="btn btn-ghost small dealer-lang"
              onClick={toggle}
              aria-label={t("Switch language", "بدّل اللغة")}
            >
              {lang === "ar" ? "EN" : "ع"}
            </button>
          ) : null}
          <button className="btn btn-primary" type="button" onClick={() => setLeadOpen(true)}>
            {t("I'm interested", "أنا مهتم")}
          </button>
          {wa ? (
            <a className="btn btn-ghost" href={wa} target="_blank" rel="noreferrer">
              {t("WhatsApp the showroom", "واتساب المعرض")}
            </a>
          ) : null}
          {dealer.phone ? (
            <a className="btn btn-ghost" href={`tel:${dealer.phone.replace(/\s+/g, "")}`}>
              {t("Call the showroom", "اتصل بالمعرض")}
            </a>
          ) : null}
        </div>
      </header>

      {leadOpen ? (
        leadDone ? (
          <div className="panel lead-done" role="status">
            <p className="lead-done-title">
              {t("Sent. The showroom will call you.", "تم. المعرض هيكلمك.")}
            </p>
            <p className="muted small">
              {t(
                `Your number went to ${dealer.name} with this car.`,
                `رقمك وصل لـ ${dealer.name} مع العربية دي.`,
              )}
            </p>
            {wa ? (
              <a className="btn btn-primary" href={wa} target="_blank" rel="noreferrer">
                {t("Message them now on WhatsApp", "كلمهم على واتساب دلوقتي")}
              </a>
            ) : null}
          </div>
        ) : (
          <form className="panel lead-form" onSubmit={submitLead}>
            <div className="panel-head">
              <h2>{t("Ask about this car", "اسأل عن العربية دي")}</h2>
              <span className="muted small">{t("Goes straight to the showroom", "بيوصل للمعرض على طول")}</span>
            </div>
            <div className="lead-form-row">
              <label className="field">
                <span>{t("Your name", "اسمك")}</span>
                <input value={leadName} onChange={(e) => setLeadName(e.target.value)} required />
              </label>
              <label className="field">
                <span>{t("Your phone", "تليفونك")}</span>
                <input
                  value={leadPhone}
                  onChange={(e) => setLeadPhone(e.target.value)}
                  inputMode="tel"
                  placeholder="+1 305 555 0142"
                  required
                />
              </label>
            </div>
            <label className="field">
              <span>{t("Message (optional)", "رسالة (اختياري)")}</span>
              <textarea rows={3} value={leadMsg} onChange={(e) => setLeadMsg(e.target.value)} />
            </label>
            <div className="lead-form-actions">
              <button className="btn btn-primary" type="submit" disabled={leadBusy}>
                {leadBusy ? t("Sending…", "بيبعت…") : t("Send to the showroom", "ابعت للمعرض")}
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => setLeadOpen(false)}>
                {t("Cancel", "إلغاء")}
              </button>
            </div>
            {leadError ? (
              <p className="dealer-error" role="alert">
                {leadError}
              </p>
            ) : null}
          </form>
        )
      ) : null}

      <div className="detail-layout">
        <div className="detail-main">
          <div className="stage dealer-stage">
            {car.images.length ? (
              <img
                className="dealer-hero"
                src={car.images[Math.min(active, car.images.length - 1)].url}
                alt={title}
              />
            ) : (
              <div className="dealer-car-noimg big">{t("No photo yet", "من غير صورة")}</div>
            )}
          </div>

          {car.images.length > 1 ? (
            <div className="dealer-thumbs">
              {car.images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  className={i === active ? "on" : ""}
                  onClick={() => setActive(i)}
                  aria-label={t(`Photo ${i + 1}`, `صورة ${i + 1}`)}
                >
                  <img src={img.url} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          ) : null}

          {car.description ? (
            <div className="detail-desc" dir="auto">
              <p>{car.description}</p>
            </div>
          ) : null}

          <section className="panel">
            <div className="panel-head">
              <h2>{t("Specifications", "المواصفات")}</h2>
              <span className={`status-chip is-${car.status || "available"}`}>{statusLabel(car.status, lang)}</span>
            </div>
            <dl className="spec-grid">
              {[
                [t("Year", "السنة"), car.year ? `${car.year}` : ""],
                [t("Mileage", "المسافة"), car.mileage ? fmtKm(car.mileage) : ""],
                [t("Fuel", "الوقود"), car.fuel ? fuelName(car.fuel, lang) : ""],
                [t("Gearbox", "الفتيس"), car.gearbox ? gearboxName(car.gearbox, lang) : ""],
                [t("Body", "الشكل"), car.body ? bodyName(car.body, lang) : ""],
                [t("Colour", "اللون"), car.color],
                [t("Condition", "الحالة"), carConditionLabel(car.car_condition || "", lang)],
                [t("Price", "السعر"), car.price ? fmtPrice(car.price, dealer.currency) : ""],
                [t("Availability", "التوفر"), statusLabel(car.status, lang)],
              ]
                .filter(([, value]) => value && value.trim() && value !== "—")
                .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>
                    <bdi>{v}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <aside className="detail-side">
          <section className="panel dealer-contact">
            <div className="panel-head">
              <h2>{dealer.name}</h2>
            </div>
            <p className="muted small">{dealer.city}</p>
            <div className="dealer-contact-rows">
              {dealer.phone ? (
                <a href={`tel:${dealer.phone.replace(/\s+/g, "")}`}>☎ {dealer.phone}</a>
              ) : null}
              {wa ? (
                <a href={wa} target="_blank" rel="noreferrer">
                  ✆ {t("WhatsApp", "واتساب")}
                </a>
              ) : null}
              <Link to={`/d/${dealer.slug}`}>
                {t("See the whole showroom", "شوف المعرض كله")}
              </Link>
            </div>
            {wa ? (
              <a className="btn btn-primary" href={wa} target="_blank" rel="noreferrer">
                {t("Book a viewing", "احجز معاينة")}
              </a>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
