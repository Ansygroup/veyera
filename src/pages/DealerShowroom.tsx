import { useEffect, useState, type CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import {
  dealerApi,
  fmtKm,
  fmtPrice,
  waLink,
  type Dealer,
  type DealerCar,
} from "../lib/dealerApi";
import { fuelName, gearboxName, useI18n } from "../lib/i18n";
import { statusLabel } from "../lib/carStatus";
import { carConditionLabel } from "../lib/carCondition";
import { hasBothLanguages } from "../lib/dealerApi";
import ShowroomChat from "../components/ShowroomChat";

export function DealerCarCard({ car, currency, slug }: { car: DealerCar; currency: string; slug: string }) {
  const { t, lang } = useI18n();
  const first = car.images[0];
  return (
    <article className="dcard">
      <Link to={`/d/${slug}/car/${car.id}`} className="dcard-art">
        {first ? (
          <img src={first.url} alt={`${car.year} ${car.make} ${car.model}`} loading="lazy" />
        ) : (
          <div className="dealer-car-noimg">{t("No photo yet", "من غير صورة")}</div>
        )}
        {car.status !== "available" ? <span className="badge used">{statusLabel(car.status, lang)}</span> : null}
      </Link>
      <div className="dcard-body">
        <h3>
          <Link to={`/d/${slug}/car/${car.id}`}>
            <bdi dir="ltr">
              {car.year} {car.make} {car.model}
            </bdi>
          </Link>
        </h3>
        <p className="dcard-price">
          <bdi>{fmtPrice(car.price, currency)}</bdi>
        </p>
        <p className="muted small">
          <bdi>{fmtKm(car.mileage)}</bdi>
          {car.fuel ? ` · ${fuelName(car.fuel, lang)}` : ""}
          {car.gearbox ? ` · ${gearboxName(car.gearbox, lang)}` : ""}
          {car.car_condition ? ` · ${carConditionLabel(car.car_condition, lang)}` : ""}
        </p>
      </div>
    </article>
  );
}

export default function DealerShowroom() {
  const { slug = "" } = useParams();
  const { t, lang, toggle, applyDefault } = useI18n();
  const [dealer, setDealer] = useState<Dealer | null>(null);
  const [cars, setCars] = useState<DealerCar[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  useEffect(() => {
    if (!slug) return;
    fetch(`/api/public/view/${encodeURIComponent(slug)}`, { method: "POST", keepalive: true }).catch(() => {});
  }, [slug]);

  useEffect(() => {
    let alive = true;
    dealerApi
      .publicDealer(slug)
      .then(({ dealer: d, cars: list }) => {
        if (!alive) return;
        setDealer(d);
        setCars(list);
        applyDefault(d.default_lang === "ar" ? "ar" : "en");
        setState("ready");
        document.title = [d.name, d.city].filter(Boolean).join(" — ") + " | Veyera";
      })
      .catch(() => alive && setState("missing"));
    return () => {
      alive = false;
    };
  }, [slug]);

  if (state === "loading") {
    return (
      <div className="page">
        <p className="muted">{t("Loading the showroom…", "بجيب المعرض…")}</p>
      </div>
    );
  }

  if (state === "missing" || !dealer) {
    return (
      <div className="page notfound">
        <h1 className="display-sm">{t("No showroom here.", "مفيش معرض بالاسم ده.")}</h1>
        <p className="muted">
          {t("The link may be wrong, or the showroom closed.", "يمكن اللينك غلط أو المعرض قفل.")}
        </p>
        <Link className="btn btn-primary" to="/buy">
          {t("Browse the Veyera inventory", "شوف معرض فييرا")}
        </Link>
      </div>
    );
  }

  const wa = waLink(
    dealer.whatsapp || dealer.phone,
    t(`Hello ${dealer.name}, I saw your stock on Veyera.`, `أهلاً ${dealer.name}، شفت مخزونكم على فييرا.`),
  );

  const mark = dealer.logo_url ? (
    <img className="showroom-logo" src={dealer.logo_url} alt={dealer.name} />
  ) : (
    <span className="showroom-logo-letter" aria-hidden="true">
      {dealer.name.trim().charAt(0)}
    </span>
  );

  return (
    <div
      className="page showroom"
      style={dealer.brand_color ? ({ "--accent": dealer.brand_color } as CSSProperties) : undefined}
    >
      <header className="showroom-head">
        <div className="showroom-brand">
          {mark}
          <div>
            <p className="eyebrow">{t("Showroom", "معرض")}</p>
            <h1 className="display-sm">{dealer.name}</h1>
          </div>
        </div>
        <div className="showroom-info">
            <p>
              {cars.length} {t("cars in stock", "عربية في المخزون")}
              {dealer.city ? ` · ${dealer.city}` : ""}
            </p>
            {dealer.hours ? (
              <p dir="auto">
                {t("Open", "المواعيد")}: {dealer.hours}
              </p>
            ) : null}
            {dealer.address ? (
              <p dir="auto">
                {t("Address", "العنوان")}: {dealer.address}
              </p>
            ) : null}
            {dealer.about ? (
              <p dir="auto" className="showroom-about">
                {dealer.about}
              </p>
            ) : null}
            <div className="showroom-actions">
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
            {wa ? (
              <a className="btn btn-primary" href={wa} target="_blank" rel="noreferrer">
                {t("WhatsApp", "واتساب")}
              </a>
            ) : null}
            {dealer.phone ? (
              <a className="btn btn-ghost" href={`tel:${dealer.phone.replace(/\s+/g, "")}`}>
                <bdi>{dealer.phone}</bdi>
              </a>
            ) : null}
            {dealer.map_url ? (
              <a className="btn btn-ghost" href={dealer.map_url} target="_blank" rel="noreferrer">
                {t("Open the map", "افتح الخريطة")}
              </a>
            ) : null}
            </div>
        </div>
      </header>

      {cars.length === 0 ? (
        <div className="empty">
          <h3>{t("Nothing in stock right now.", "مفيش عربيات في المخزون دلوقتي.")}</h3>
          <p className="muted">{t("Check back soon.", "ابص تاني قريب.")}</p>
        </div>
      ) : (
        <div className="dgrid">
          {cars.map((car) => (
            <DealerCarCard key={car.id} car={car} currency={dealer.currency} slug={dealer.slug} />
          ))}
        </div>
      )}

      <footer className="showroom-foot">
        <p className="showroom-foot-name">{dealer.name}</p>
        {dealer.address ? <p dir="auto">{dealer.address}</p> : null}
        {dealer.phone ? (
          <p>
            <a href={`tel:${dealer.phone.replace(/\s+/g, "")}`}>
              <bdi>{dealer.phone}</bdi>
            </a>
          </p>
        ) : wa ? (
          <p>
            <a href={wa} target="_blank" rel="noreferrer">
              {t("WhatsApp", "واتساب")}
            </a>
          </p>
        ) : null}
        <p className="showroom-foot-year">{new Date().getFullYear()}</p>
      </footer>

      <ShowroomChat
        slug={dealer.slug}
        dealerName={dealer.name}
        whatsapp={dealer.whatsapp || dealer.phone || ""}
        currency={dealer.currency}
      />
    </div>
  );
}
