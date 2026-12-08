import { Link } from "react-router-dom";
import { CARS, DELIVERY } from "../data/cars";
import CarCard from "../components/CarCard";
import { money, km } from "../lib/format";
import { useStore } from "../store";
import { bodyName, conditionName, fuelName, useI18n } from "../lib/i18n";

export function Saved() {
  const { saved, compare, clearCompare } = useStore();
  const { t } = useI18n();
  const cars = CARS.filter((c) => saved.includes(c.slug));
  const compareCars = CARS.filter((c) => compare.includes(c.slug));

  return (
    <div className="page saved">
      <header className="page-head">
        <p className="eyebrow">{t("Your shortlist", "قائمتك المختارة")}</p>
        <h1 className="display-sm">{t("Saved", "المحفوظة")}</h1>
        <p className="section-sub">
          {cars.length
            ? t(
                `${cars.length} ${cars.length === 1 ? "car" : "cars"} kept for later. Saved cars stay on this device.`,
                `${cars.length} سيارة محفوظة لوقت لاحق. تبقى السيارات المحفوظة على هذا الجهاز.`,
              )
            : t(
                "Nothing saved yet. Tap the heart on any car to keep it here.",
                "لا شيء محفوظ بعد. اضغط القلب على أي سيارة لتبقى هنا.",
              )}
        </p>
      </header>

      {cars.length === 0 ? (
        <div className="empty">
          <h3>{t("Your shortlist is empty", "قائمتك المختارة فارغة")}</h3>
          <p className="muted">
            {t(
              "Start with the electrics under $50k, or ask the assistant on the home page.",
              "ابدأ بالسيارات الكهربائية بأقل من 50 ألف دولار، أو اسأل المساعد في الصفحة الرئيسية.",
            )}
          </p>
          <Link className="btn btn-primary" to="/buy">
            {t("Browse inventory", "تصفّح المعرض")}
          </Link>
        </div>
      ) : (
        <div className="grid">
          {cars.map((c) => (
            <CarCard key={c.slug} car={c} />
          ))}
        </div>
      )}

      {compareCars.length > 0 && (
        <section className="panel compare-teaser">
          <div className="panel-head">
            <h2>{t("Ready to compare", "جاهزة للمقارنة")}</h2>
            <button type="button" className="link-under" onClick={clearCompare}>
              {t("Clear selection", "مسح الاختيار")}
            </button>
          </div>
          <div className="compare-teaser-row">
            {compareCars.map((c) => (
              <span className="teaser-pill" key={c.slug}>
                {c.brand} {c.model}
              </span>
            ))}
            <Link className="btn btn-primary" to="/saved/compare">
              {t(
                `Compare ${compareCars.length} side by side`,
                `قارن ${compareCars.length} جنبًا إلى جنب`,
              )}
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}

export function Compare() {
  const { compare, toggleCompare } = useStore();
  const { t, lang } = useI18n();
  const cars = CARS.filter((c) => compare.includes(c.slug));

  const rows: [string, (c: (typeof CARS)[number]) => string][] = [
    [t("On the road", "السعر على الطريق"), (c) => money(c.price + DELIVERY)],
    [t("Year", "السنة"), (c) => `${c.year}`],
    [t("Body", "الهيكل"), (c) => bodyName(c.body, lang)],
    [t("Fuel", "الوقود"), (c) => fuelName(c.fuel, lang)],
    [t("Engine", "المحرك"), (c) => c.engine],
    [t("Power", "القوة"), (c) => `${c.power} hp`],
    [t("Torque", "العزم"), (c) => `${c.torque} Nm`],
    [t("0–100 km/h", "من 0 إلى 100"), (c) => `${c.zeroTo100} s`],
    [t("Gearbox", "ناقل الحركة"), (c) => c.gearbox],
    [t("Drive", "الدفع"), (c) => c.drive],
    [t("Seats", "المقاعد"), (c) => `${c.seats}`],
    [t("Mileage", "المسافة"), (c) => km(c.mileage, "km")],
    [t("Range / economy", "المدى / الاستهلاك"), (c) => (c.range ? `${c.range} km` : c.economy)],
    [t("Condition", "الحالة"), (c) => conditionName(c.condition, lang)],
  ];

  return (
    <div className="page compare-page">
      <nav className="crumbs">
        <Link to="/saved">{t("Saved", "المحفوظة")}</Link>
        <span>/</span>
        <em>{t("Compare", "المقارنة")}</em>
      </nav>
      <header className="page-head">
        <p className="eyebrow">{t("Side by side", "جنبًا إلى جنب")}</p>
        <h1 className="display-sm">{t("Compare cars", "قارن السيارات")}</h1>
        <p className="section-sub">
          {t(
            "Up to three cars, the numbers that actually change the decision. Pick more from the inventory.",
            "حتى ثلاث سيارات، والأرقام التي تغيّر القرار فعلًا. اختر المزيد من المعرض.",
          )}
        </p>
      </header>

      {cars.length === 0 ? (
        <div className="empty">
          <h3>{t("No cars selected", "لم تُختر سيارات")}</h3>
          <p className="muted">
            {t(
              "Use the Compare button on any listing. You can compare up to three at a time.",
              "استخدم زر المقارنة على أي سيارة. يمكنك مقارنة ثلاث في المرة.",
            )}
          </p>
          <Link className="btn btn-primary" to="/buy">
            {t("Choose cars", "اختر سيارات")}
          </Link>
        </div>
      ) : (
        <>
          <div className="compare-scroll">
            <table className="compare-table">
              <thead>
                <tr>
                  <th />
                  {cars.map((c) => (
                    <th key={c.slug}>
                      <Link to={`/car/${c.slug}`} className="cmp-car">
                        <strong>
                          {c.year} {c.brand}
                        </strong>
                        <span>{c.model}</span>
                      </Link>
                      <button
                        type="button"
                        className="link-under small"
                        onClick={() => toggleCompare(c.slug)}
                      >
                        {t("Remove", "إزالة")}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, get]) => (
                  <tr key={label}>
                    <th>{label}</th>
                    {cars.map((c) => (
                      <td key={c.slug}>{get(c)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="compare-cta">
            <p className="muted small">
              {t(
                "Prices include delivery and prep. Mileage is as listed by the dealer.",
                "الأسعار تشمل التسليم والتجهيز. المسافة كما يذكرها المعرض.",
              )}
            </p>
            <Link className="btn btn-primary" to="/buy">
              {t("Add another car", "أضف سيارة أخرى")}
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
