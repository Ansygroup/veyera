import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API } from "../lib/dealerApi";

type Facet = { value: string; count: number };
type StockCar = {
  id: string;
  make: string;
  model: string;
  year: number;
  price: number;
  currency: string;
  units: string;
  mileage: number;
  fuel: string;
  gearbox: string;
  body: string;
  color: string;
  images: { url: string }[];
  dealer: { name: string; slug: string; city: string; units?: string };
};

// Currency and units travel with each car, so the same page works for any market.
const money = (n: number, cur: string) => {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: cur || "USD",
      maximumFractionDigits: 0,
    }).format(n);
  } catch {
    return (cur || "") + " " + new Intl.NumberFormat(undefined).format(n);
  }
};

const distance = (n: number, units: string) =>
  new Intl.NumberFormat(undefined).format(n) + " " + (units === "mi" ? "mi" : "km");

const EMPTY = {
  q: "",
  make: "",
  body: "",
  fuel: "",
  gearbox: "",
  city: "",
  price_max: "",
  sort: "price_asc",
};

export function StockBrowser() {
  const [cars, setCars] = useState<StockCar[]>([]);
  const [facets, setFacets] = useState<Record<string, Facet[]>>({});
  const [total, setTotal] = useState(0);
  const [demoCount, setDemoCount] = useState(0);
  const [limit, setLimit] = useState(12);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filters, setFilters] = useState({ ...EMPTY });

  const set = (key: keyof typeof EMPTY, value: string) => {
    setLimit(12);
    setFilters((f) => ({ ...f, [key]: value }));
  };

  useEffect(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.set(k, String(v));
    });
    params.set("limit", String(limit));
    let alive = true;
    setLoading(true);
    fetch(API + "/public/cars?" + params.toString())
      .then((r) => r.json())
      .then((d) => {
        if (!alive) return;
        setCars(Array.isArray(d.cars) ? d.cars : []);
        setFacets(d.facets || {});
        setTotal(d.total || 0);
        setDemoCount(d.demo || 0);
        setFailed(false);
      })
      .catch(() => {
        if (alive) setFailed(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [JSON.stringify(filters), limit]);

  const makes = facets.makes || [];
  const bodies = facets.bodies || [];
  const fuels = facets.fuels || [];
  const gearboxes = facets.gearboxes || [];
  const cities = facets.cities || [];
  const priceCeil = cars.reduce((m, c) => Math.max(m, c.price), 0) || 100000;
  const steps = [0.5, 0.75, 1, 1.5, 2].map((f) => Math.round((priceCeil * f) / 1000) * 1000);
  const active =
    filters.q ||
    filters.make ||
    filters.body ||
    filters.fuel ||
    filters.gearbox ||
    filters.city ||
    filters.price_max;

  return (
    <section className="mk-browser" id="stock">
      <div className="mk-search">
        <input
          type="search"
          value={filters.q}
          onChange={(e) => set("q", e.target.value)}
          placeholder="Search make or model"
          aria-label="Search stock"
        />
        <select value={filters.city} onChange={(e) => set("city", e.target.value)} aria-label="City">
          <option value="">Any city</option>
          {cities.map((c) => (
            <option key={c.value} value={c.value}>
              {c.value} ({c.count})
            </option>
          ))}
        </select>
        <a className="mk-go" href="#stock">
          Search
        </a>
      </div>

      <div className="mk-filters">
        <select value={filters.make} onChange={(e) => set("make", e.target.value)} aria-label="Make">
          <option value="">Any make</option>
          {makes.map((m) => (
            <option key={m.value} value={m.value}>
              {m.value} ({m.count})
            </option>
          ))}
        </select>
        <select value={filters.body} onChange={(e) => set("body", e.target.value)} aria-label="Body">
          <option value="">Any body</option>
          {bodies.map((b) => (
            <option key={b.value} value={b.value}>
              {b.value}
            </option>
          ))}
        </select>
        <select value={filters.fuel} onChange={(e) => set("fuel", e.target.value)} aria-label="Fuel">
          <option value="">Any fuel</option>
          {fuels.map((f) => (
            <option key={f.value} value={f.value}>
              {f.value}
            </option>
          ))}
        </select>
        <select value={filters.gearbox} onChange={(e) => set("gearbox", e.target.value)} aria-label="Transmission">
          <option value="">Any transmission</option>
          {gearboxes.map((g) => (
            <option key={g.value} value={g.value}>
              {g.value}
            </option>
          ))}
        </select>
        <select value={filters.price_max} onChange={(e) => set("price_max", e.target.value)} aria-label="Max price">
          <option value="">Any price</option>
          {steps.map((p, i) => (
            <option key={p} value={String(p)}>
              {i === 0 ? "Up to " : ""}
              {money(p, cars[0] ? cars[0].currency : "USD")}
            </option>
          ))}
        </select>
        <select value={filters.sort} onChange={(e) => set("sort", e.target.value)} aria-label="Sort">
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="newest">Newest listed</option>
          <option value="mileage">Lowest mileage</option>
        </select>
        {active ? (
          <button type="button" className="mk-clear" onClick={() => setFilters({ ...EMPTY })}>
            Clear filters
          </button>
        ) : null}
      </div>

      {demoCount > 0 ? (
        <p className="mk-demo">
          Sample inventory: these cars are examples from a demo showroom. Real stock appears here the moment a showroom
          adds it.
        </p>
      ) : null}

      <p className="mk-count">
        {loading
          ? "Loading stock…"
          : failed
          ? "Stock is not loading right now."
          : total + (total === 1 ? " car available" : " cars available") +
            (!failed && cars.length < total ? " · showing " + cars.length : "")}
      </p>

      {failed ? null : (
        <div className="mk-grid">
          {cars.map((c) => (
            <Link className="mk-card" to={"/car/" + c.id} key={c.id}>
              <div className="mk-thumb">
                {c.images && c.images[0] ? (
                  <img src={c.images[0].url} alt={c.year + " " + c.make + " " + c.model} loading="lazy" />
                ) : (
                  <span className="mk-nophoto">No photo yet</span>
                )}
                <span className="mk-year">{c.year}</span>
              </div>
              <div className="mk-body">
                <h3>
                  {c.make} {c.model}
                </h3>
                <p className="mk-price">{money(c.price, c.currency)}</p>
                <p className="mk-meta">
                  {distance(c.mileage, c.units || (c.dealer && c.dealer.units) || "km")} · {c.fuel || "Petrol"} ·{" "}
                  {c.gearbox || "Automatic"}
                </p>
                <p className="mk-dealer">
                  {c.dealer.name} · {c.dealer.city}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}

      {!loading && cars.length > 0 && cars.length < total ? (
        <button type="button" className="mk-more" onClick={() => setLimit((l) => l + 12)}>
          Show more cars
        </button>
      ) : null}

      {!loading && !failed && cars.length === 0 ? (
        <div className="mk-empty">
          <p>No cars match that yet.</p>
          <button type="button" onClick={() => setFilters({ ...EMPTY })}>
            Clear filters
          </button>
        </div>
      ) : null}
    </section>
  );
}
