import { Link } from "react-router-dom";
import type { Car } from "../types";
import CarArt from "./CarArt";
import { money, km } from "../lib/format";
import { useStore } from "../store";
import { conditionName, useI18n } from "../lib/i18n";

export default function CarCard({ car, compactArt }: { car: Car; compactArt?: boolean }) {
  const { isSaved, toggleSaved, prefs } = useStore();
  const { t, lang } = useI18n();
  const saved = isSaved(car.slug);
  const spec =
    car.fuel === "Electric" && car.range
      ? t(`${car.range} km range`, `مدى ${car.range} كم`)
      : car.engine;

  return (
    <article className="car-card">
      <div className={`card-art ${compactArt ? "compact" : ""}`}>
        <div className="badges">
          <span className={`badge ${car.condition === "New" ? "new" : "used"}`}>
            {conditionName(car.condition, lang)}
          </span>
          {car.priceDrop ? (
            <span className="badge drop">−{money(car.priceDrop)}</span>
          ) : null}
        </div>
        <button
          type="button"
          className={`save-btn ${saved ? "on" : ""}`}
          aria-pressed={saved}
          aria-label={
            saved ? t("Remove from saved", "إزالة من المحفوظة") : t("Save this car", "احفظ هذه السيارة")
          }
          onClick={() => {
            toggleSaved(car.slug);
          }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path
              d="M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 4.65-7 9-7 9Z"
              fill={saved ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <Link
          to={`/car/${car.slug}`}
          className="card-open"
          aria-label={t(
            `Open ${car.year} ${car.brand} ${car.model}`,
            `افتح ${car.year} ${car.brand} ${car.model}`,
          )}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
            <path
              d="M7 17 17 7M9 7h8v8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </Link>
        <Link to={`/car/${car.slug}`} aria-label={`${car.year} ${car.brand} ${car.model}`}>
          <CarArt
            id={`card-${car.slug}`}
            slug={car.slug}
            alt={`${car.year} ${car.brand} ${car.model}`}
            body={car.body}
            paint={car.paint}
            ink={car.ink}
            className="art"
          />
        </Link>
      </div>
      <div className="card-body">
        <Link to={`/car/${car.slug}`} className="card-title">
          {car.year} {car.brand} {car.model}
        </Link>
        <p className="card-meta">
          {km(car.mileage, prefs.units)} · {car.gearbox}
        </p>
        <div className="card-foot">
          <strong>{money(car.price)}</strong>
          <span>{spec}</span>
        </div>
      </div>
    </article>
  );
}
