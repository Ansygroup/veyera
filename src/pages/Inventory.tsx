import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CARS, BRANDS, BODIES, FUELS } from "../data/cars";
import CarCard from "../components/CarCard";
import { money, km } from "../lib/format";
import { useStore } from "../store";
import { bodyName, conditionName, fuelName, useI18n } from "../lib/i18n";
import type { Body, Fuel } from "../types";

const TABS = ["All", "New", "Used", "Electric"] as const;
type Tab = (typeof TABS)[number];

type Sort = "best" | "price-asc" | "price-desc" | "newest" | "mileage";

const tabFromParam = (p?: string): Tab => {
  if (!p) return "All";
  const match = TABS.find((t) => t.toLowerCase() === p.toLowerCase());
  return match ?? "All";
};

export default function Inventory() {
  const [params, setParams] = useSearchParams();
  const routeParams = useParams();
  const { compare, toggleCompare, inCompare, clearCompare } = useStore();
  const { t, lang } = useI18n();

  const [tab, setTab] = useState<Tab>(tabFromParam(routeParams.tab));
  const [brand, setBrand] = useState(params.get("brand") ?? "Any");
  const paramFuel = params.get("fuel");
  const paramBody = params.get("body");
  const [fuel, setFuel] = useState(
    FUELS.find((f) => f.toLowerCase() === (paramFuel ?? "").toLowerCase()) ?? "Any fuel",
  );
  const [price, setPrice] = useState("Any price");
  const [budget, setBudget] = useState(() => Number(params.get("max")) || 0);
  const [sort, setSort] = useState<Sort>("best");
  const [bodies, setBodies] = useState<Body[]>(
    paramBody && BODIES.includes(paramBody as Body) ? [paramBody as Body] : [],
  );

  useEffect(() => {
    setTab(tabFromParam(routeParams.tab));
  }, [routeParams.tab]);

  const cars = useMemo(() => {
    let list = [...CARS];
    if (tab === "New") list = list.filter((c) => c.condition === "New");
    if (tab === "Used") list = list.filter((c) => c.condition === "Used");
    if (tab === "Electric") list = list.filter((c) => c.fuel === "Electric");
    if (brand !== "Any") list = list.filter((c) => c.brand === brand);
    if (fuel !== "Any fuel") list = list.filter((c) => c.fuel === (fuel as Fuel));
    if (budget) list = list.filter((c) => c.price <= budget);
    if (price !== "Any price") {
      const cap = {
        "Under $15k": 15000,
        "Under $30k": 30000,
        "Under $50k": 50000,
        "Under $75k": 75000,
      }[price as "Under $15k"];
      if (cap) list = list.filter((c) => c.price <= cap);
    }
    if (bodies.length) list = list.filter((c) => bodies.includes(c.body));

    switch (sort) {
      case "price-asc":
        list.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        list.sort((a, b) => b.price - a.price);
        break;
      case "newest":
        list.sort((a, b) => b.year - a.year || a.mileage - b.mileage);
        break;
      case "mileage":
        list.sort((a, b) => a.mileage - b.mileage);
        break;
      default:
        list.sort(
          (a, b) =>
            Number(b.condition === "New") - Number(a.condition === "New") ||
            b.views - a.views,
        );
    }
    return list;
  }, [tab, brand, fuel, price, budget, sort, bodies]);

  const from = cars.length ? Math.min(...cars.map((c) => c.price)) : 0;

  const pickBrand = (b: string) => {
    setBrand(b);
    const next = new URLSearchParams(params);
    if (b === "Any") next.delete("brand");
    else next.set("brand", b);
    setParams(next, { replace: true });
  };

  const reset = () => {
    pickBrand("Any");
    setFuel("Any fuel");
    setPrice("Any price");
    setBudget(0);
    setBodies([]);
  };

  const prices: [string, string][] = [
    ["Any price", t("Any price", "أي سعر")],
    ["Under $15k", t("Under $15k", "أقل من 15 ألف $")],
    ["Under $30k", t("Under $30k", "أقل من 30 ألف $")],
    ["Under $50k", t("Under $50k", "أقل من 50 ألف $")],
    ["Under $75k", t("Under $75k", "أقل من 75 ألف $")],
  ];

  // No demo inventory on the public site. Until a showroom's stock is wired to the
  // real API, this page says that plainly instead of listing cars nobody owns.
  return (
    <div className="page inventory">
      <header className="inv-head">
        <p className="eyebrow">{t("Inventory", "المخزون")}</p>
        <h1 className="display-sm">
          {t(
            "Your stock appears here once your showroom is connected.",
            "المخزون بيظهر هنا لما معرضك يتربط.",
          )}
        </h1>
        <p className="section-sub">
          {t("If you own the showroom, start here.", "لو انت صاحب المعرض، ابدأ من هنا.")}
        </p>
        <Link className="btn btn-primary" to="/signup">
          {t("Open your showroom", "افتح معرضك")}
        </Link>
      </header>
    </div>
  );

  return (
    <div className="page inventory">
      <header className="inv-head">
        <p className="eyebrow">{t("Inventory · Denver", "المعرض · دنفر")}</p>
        <h1 className="display-sm">{t("Every car, checked.", "كل سيارة، مفحوصة.")}</h1>
        <p className="section-sub">
          {t(
            `${CARS.length} cars near Denver, inspected and photographed by Veyera. Prices shown are on the road, delivery included.`,
            `${CARS.length} سيارة قرب دنفر، مفحوصة ومصوّرة من فييرا. الأسعار المعروضة شاملة التسليم.`,
          )}
        </p>
      </header>

      <div className="inv-tabs">
        {TABS.map((x) => {
          const n =
            x === "All"
              ? CARS.length
              : x === "Electric"
                ? CARS.filter((c) => c.fuel === "Electric").length
                : CARS.filter((c) => c.condition === x).length;
          const label =
            x === "All"
              ? t("All cars", "كل السيارات")
              : conditionName(x, lang);
          return (
            <button
              key={x}
              type="button"
              className={`tab ${tab === x ? "on" : ""}`}
              onClick={() => setTab(x)}
            >
              {label}
              <span>{n}</span>
            </button>
          );
        })}
      </div>

      <div className="filters">
        <label className="select">
          <span className="muted small">{t("Marque", "الماركة")}</span>
          <select value={brand} onChange={(e) => pickBrand(e.target.value)}>
            <option value="Any">{t("Any", "الكل")}</option>
            {BRANDS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
        <label className="select">
          <span className="muted small">{t("Fuel", "الوقود")}</span>
          <select value={fuel} onChange={(e) => setFuel(e.target.value)}>
            <option value="Any fuel">{t("Any fuel", "أي وقود")}</option>
            {FUELS.map((f) => (
              <option key={f} value={f}>
                {fuelName(f, lang)}
              </option>
            ))}
          </select>
        </label>
        <label className="select">
          <span className="muted small">{t("Price", "السعر")}</span>
          <select
            value={price}
            onChange={(e) => {
              setPrice(e.target.value);
              setBudget(0);
            }}
          >
            {prices.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="select">
          <span className="muted small">{t("Sort", "الترتيب")}</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="best">{t("Best match", "أفضل تطابق")}</option>
            <option value="price-asc">{t("Price: low to high", "السعر: من الأقل")}</option>
            <option value="price-desc">{t("Price: high to low", "السعر: من الأعلى")}</option>
            <option value="newest">{t("Newest first", "الأحدث أولًا")}</option>
            <option value="mileage">{t("Lowest mileage", "أقل مسافة")}</option>
          </select>
        </label>
      </div>

      <div className="body-chips">
        {BODIES.map((b) => (
          <button
            key={b}
            type="button"
            className={`chip ${bodies.includes(b) ? "on" : ""}`}
            onClick={() =>
              setBodies((cur) =>
                cur.includes(b) ? cur.filter((x) => x !== b) : [...cur, b],
              )
            }
          >
            {bodyName(b, lang)}
          </button>
        ))}
      </div>

      <div className="inv-meta">
        <p>
          <strong>{cars.length}</strong>{" "}
          {t(cars.length === 1 ? "car" : "cars", cars.length === 1 ? "سيارة" : "سيارات")}
          {cars.length ? <> {t("from", "من")} {money(from)}</> : null}
        </p>
        {(brand !== "Any" || fuel !== "Any fuel" || price !== "Any price" || bodies.length > 0) && (
          <button type="button" className="link-under" onClick={reset}>
            {t("Clear filters", "مسح الفلاتر")}
          </button>
        )}
      </div>

      {cars.length === 0 ? (
        <div className="empty">
          <h3>{t("Nothing matches those filters", "لا شيء يطابق هذه الفلاتر")}</h3>
          <p className="muted">
            {t(
              "Try widening the price or removing a body style. The inventory turns over every week.",
              "جرّب توسيع نطاق السعر أو إزالة نوع الهيكل. المخزون يتجدد كل أسبوع.",
            )}
          </p>
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => {
              reset();
              setTab("All");
            }}
          >
            {t("Reset everything", "إعادة تعيين الكل")}
          </button>
        </div>
      ) : (
        <div className="grid">
          {cars.map((c) => (
            <div key={c.slug} className="grid-item">
              <CarCard car={c} />
              <button
                type="button"
                className={`compare-toggle ${inCompare(c.slug) ? "on" : ""}`}
                onClick={() => toggleCompare(c.slug)}
              >
                {inCompare(c.slug)
                  ? t("In comparison", "في المقارنة")
                  : t("Compare", "قارن")}
              </button>
            </div>
          ))}
        </div>
      )}

      {compare.length > 0 && (
        <div className="compare-bar">
          <div className="compare-thumbs">
            {compare.map((slug) => {
              const c = CARS.find((x) => x.slug === slug);
              if (!c) return null;
              return (
                <button
                  key={slug}
                  type="button"
                  className="thumb"
                  onClick={() => toggleCompare(slug)}
                  title={t(`Remove ${c.model}`, `إزالة ${c.model}`)}
                >
                  {c.brand[0]}
                  <span>{c.model.split(" ")[0]}</span>
                </button>
              );
            })}
            {compare.length < 3 && (
              <span className="muted small">
                {t("Add up to 3 cars to compare", "أضف حتى 3 سيارات للمقارنة")}
              </span>
            )}
          </div>
          <div className="compare-actions">
            <button type="button" className="link-under" onClick={clearCompare}>
              {t("Clear", "مسح")}
            </button>
            <Link className="btn btn-primary" to="/saved/compare">
              {t(`Compare ${compare.length}`, `قارن ${compare.length}`)}
            </Link>
          </div>
        </div>
      )}

      <p className="inv-foot muted small">
        {t(
          `Showing ${cars.length} of ${CARS.length} cars · updated today · all mileage is ${
            km(1).includes("mi") ? "miles" : "kilometres"
          }`,
          `عرض ${cars.length} من ${CARS.length} سيارة · محدّث اليوم · كل المسافات بالكيلومترات`,
        )}
      </p>
    </div>
  );
}
