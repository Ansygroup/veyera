import { useMemo, useState } from "react";
import { Link, NavLink, useSearchParams } from "react-router-dom";
import { CARS, DELIVERY, carBySlug } from "../data/cars";
import CarArt from "../components/CarArt";
import { Bars, Sparkline } from "../components/Charts";
import { money, monthName, shortDate } from "../lib/format";
import {
  LENDERS,
  TERMS,
  balanceSeries,
  monthlyPayment,
  payoffDate,
  totalInterest,
} from "../lib/finance";
import { useStore } from "../store";
import { useI18n } from "../lib/i18n";

const TABS = (t: (en: string, ar: string) => string) => [
  { to: "/finance/calculator", label: t("Calculator", "الحاسبة") },
  { to: "/finance/offers", label: t("Offers", "العروض") },
  { to: "/finance/orders", label: t("My orders", "طلباتي") },
];

export default function Finance() {
  const [params] = useSearchParams();
  const { t, lang } = useI18n();
  const TABS_LIST = TABS(t);
  const initial = carBySlug(params.get("car") ?? "") ?? CARS[0];
  const [slug, setSlug] = useState(initial.slug);
  const car = carBySlug(slug) ?? CARS[0];
  const onRoad = car.price + DELIVERY;

  const [down, setDown] = useState(13000);
  const [trade, setTrade] = useState(0);
  const [apr, setApr] = useState(4.9);
  const [term, setTerm] = useState(60);

  const principal = Math.max(0, onRoad - down - trade);
  const pay = monthlyPayment(principal, apr, term);
  const interest = totalInterest(principal, apr, term);
  const total = principal + interest;
  const balances = useMemo(() => balanceSeries(principal, apr, term), [principal, apr, term]);
  const { orders, notify, advanceOrder, cancelOrder } = useStore();

  return (
    <div className="page finance">
      <header className="page-head">
        <p className="eyebrow">{t("Veyera Finance", "فييرا للتمويل")}</p>
        <h1 className="display-sm">{t("Finance", "التمويل")}</h1>
        <p className="section-sub">
          {t(
            "Work out a loan, compare lenders and follow your orders. Every number on this page is live — slide anything.",
            "احسب قرضًا، وقارن الممولين، وتتبع طلباتك. كل الأرقام في هذه الصفحة مباشرة — حرك أي شيء.",
          )}
        </p>
      </header>

      <div className="inv-tabs">
        {TABS_LIST.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) => `tab ${isActive ? "on" : ""}`}
          >
            {tab.label}
            {tab.label === t("My orders", "طلباتي") && orders.length ? (
              <span>{orders.length}</span>
            ) : null}
          </NavLink>
        ))}
      </div>

      <div className="fin-layout">
        <div className="fin-col">
          <section className="panel">
            <div className="panel-head">
              <h2>{t("Your plan", "خطتك")}</h2>
              <span className="muted small">
                {t("Everything updates as you slide", "كل شيء يتحدث أثناء التحريك")}
              </span>
            </div>

            <label className="field">
              <span>{t("Car", "السيارة")}</span>
              <select value={slug} onChange={(e) => setSlug(e.target.value)}>
                {CARS.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.brand} {c.model} · {money(c.price + DELIVERY)}
                  </option>
                ))}
              </select>
            </label>

            <div className="fin-car">
              <CarArt
                id={`fin-${car.slug}`}
                slug={car.slug}
                alt={`${car.year} ${car.brand} ${car.model}`}
                body={car.body}
                paint={car.paint}
                ink={car.ink}
                className="art fin-art"
              />
              <div>
                <strong>{money(onRoad)}</strong>
                <span className="muted small">
                  {t("on the road, delivery included", "على الطريق، شامل التسليم")}
                </span>
              </div>
            </div>

            <label className="field">
              <span>
                {t("Down payment", "الدفعة الأولى")} <strong>{money(down)}</strong>
                <em className="muted small">
                  {t(
                    `${Math.round((down / onRoad) * 100)}% of the price`,
                    `${Math.round((down / onRoad) * 100)}% من السعر`,
                  )}
                </em>
              </span>
              <input
                type="range"
                min={0}
                max={Math.round(onRoad * 0.6)}
                step={500}
                value={down}
                onChange={(e) => setDown(Number(e.target.value))}
              />
            </label>

            <label className="field">
              <span>
                {t("Trade-in", "الاستبدال")} <strong>{money(trade)}</strong>
              </span>
              <input
                type="range"
                min={0}
                max={20000}
                step={500}
                value={trade}
                onChange={(e) => setTrade(Number(e.target.value))}
              />
            </label>

            <label className="field">
              <span>
                {t("APR", "الفائدة")} <strong>{apr.toFixed(1)}%</strong>
                <em className="muted small">
                  {t("Best offer: 4.9% from Veyera Finance", "أفضل عرض: 4.9% من فييرا للتمويل")}
                </em>
              </span>
              <input
                type="range"
                min={2.9}
                max={12}
                step={0.1}
                value={apr}
                onChange={(e) => setApr(Number(e.target.value))}
              />
            </label>

            <div className="field">
              <span>{t("Term", "المدة")}</span>
              <div className="seg">
                {TERMS.map((x) => (
                  <button
                    key={x}
                    type="button"
                    className={term === x ? "on" : ""}
                    aria-pressed={term === x}
                    onClick={() => setTerm(x)}
                  >
                    {x}
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>{t("What you still owe", "ما تزال مدينًا به")}</h2>
              <span className="muted small">
                {t("Every six months, to the last payment", "كل ستة أشهر، حتى آخر دفعة")}
              </span>
            </div>
            <div className="chart-wrap">
              <Sparkline
                values={balances.map((b) => Math.round(b.balance))}
                labels={balances.map((b) =>
                  b.month === 0 ? t("Today", "اليوم") : `${Math.round(b.month / 12)}y`,
                )}
              />
            </div>
            <div className="stat-grid">
              <div className="stat">
                <span>{t("Borrowing", "المبلغ المقرض")}</span>
                <strong>{money(principal)}</strong>
              </div>
              <div className="stat">
                <span>{t("Interest", "الفائدة")}</span>
                <strong>{money(interest)}</strong>
              </div>
              <div className="stat">
                <span>{t("Total to repay", "الإجمالي للسداد")}</span>
                <strong>{money(total)}</strong>
              </div>
              <div className="stat">
                <span>{t("Paid off", "سُدد في")}</span>
                <strong>{payoffDate(term)}</strong>
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>{t("Payment by term", "القسط حسب المدة")}</h2>
              <span className="muted small">
                {t(
                  "Longer is cheaper a month, dearer overall",
                  "الأطول أرخص شهريًا، وأغلى إجمالًا",
                )}
              </span>
            </div>
            <Bars
              items={TERMS.map((x) => ({
                label: `${x} mo`,
                value: Math.round(monthlyPayment(principal, apr, x)),
              }))}
              format={(n) => money(n)}
              active={`${term} mo`}
            />
            <p className="muted small">
              {t(
                `At ${term} months you pay ${money(pay, true)} a month and ${money(interest)} in interest over the life of the loan.`,
                `في ${term} شهرًا تدفع ${money(pay, true)} شهريًا و${money(interest)} فائدة على مدة القرض.`,
              )}
            </p>
          </section>
        </div>

        <aside className="fin-col side">
          <div className="price-box">
            <span className="muted small">{t("Monthly payment", "القسط الشهري")}</span>
            <strong className="big-number">{money(pay, true)}</strong>
            <p className="muted small">
              {t(
                `${term} months · ${apr.toFixed(1)}% APR · ${money(down)} down`,
                `${term} شهرًا · فائدة ${apr.toFixed(1)}% · دفعة أولى ${money(down)}`,
              )}
            </p>
            <div className="mini-rows">
              <div>
                <span>{t("Principal", "الأصل")}</span>
                <strong>{money(principal)}</strong>
              </div>
              <div>
                <span>{t("Interest", "الفائدة")}</span>
                <strong>{money(interest)}</strong>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary full"
              onClick={() => notify(t("Application started — a soft check only", "بدأت الطلب — فحص مبدئي فقط"))}
            >
              {t("Apply with Veyera", "قدّم مع فييرا")}
            </button>
            <p className="price-note">
              {t("A soft check — it never touches your credit score.", "فحص مبدئي — لا يؤثر على سجل الائتمان.")}
            </p>
          </div>

          <div className="side-card">
            <h3>{t("Save the plan", "احفظ الخطة")}</h3>
            <p className="muted small">
              {t(
                "Reserve the car and this exact plan is attached to your order.",
                "احجز السيارة وتُرفق هذه الخطة بالضبط بطلبك.",
              )}
            </p>
            <Link className="btn btn-ghost full" to={`/car/${car.slug}`}>
              {t("Open the listing", "افتح الإعلان")} →
            </Link>
          </div>
        </aside>
      </div>

      <OffersAndOrders
        slug={slug}
        down={down}
        term={term}
        orders={orders}
        advanceOrder={advanceOrder}
        cancelOrder={cancelOrder}
        notify={notify}
        t={t}
      />
    </div>
  );
}

function OffersAndOrders({
  slug,
  down,
  term,
  orders,
  advanceOrder,
  cancelOrder,
  notify,
  t,
}: {
  slug: string;
  down: number;
  term: number;
  orders: ReturnType<typeof useStore>["orders"];
  advanceOrder: (id: string) => void;
  cancelOrder: (id: string) => void;
  notify: (m: string) => void;
  t: (en: string, ar: string) => string;
}) {
  const car = carBySlug(slug) ?? CARS[0];
  const onRoad = car.price + DELIVERY;
  const principal = Math.max(0, onRoad - down);

  return (
    <>
      <section className="panel offers">
        <div className="panel-head">
          <h2>{t("Lenders for this plan", "الممولون لهذه الخطة")}</h2>
          <span className="muted small">
            {t(`${term} months · ${money(down)} down`, `${term} شهرًا · دفعة أولى ${money(down)}`)}
          </span>
        </div>
        <div className="offer-grid">
          {LENDERS.map((l, i) => (
            <div className={`offer ${i === 0 ? "best" : ""}`} key={l.name}>
              {i === 0 && <span className="badge new">{t("Best offer", "أفضل عرض")}</span>}
              <h3>{l.name}</h3>
              <p className="muted small">{l.note}</p>
              <strong className="offer-apr">{l.apr.toFixed(1)}% APR</strong>
              <div className="offer-monthly">
                {money(monthlyPayment(principal + l.fee, l.apr, term), true)}
                <span>/mo</span>
              </div>
              <p className="muted small">
                {money(totalInterest(principal + l.fee, l.apr, term))}{" "}
                {t("interest", "فائدة")}
                {l.fee ? ` + ${money(l.fee)} ${t("fee", "رسوم")}` : ""}
              </p>
              <button
                type="button"
                className="btn btn-ghost full"
                onClick={() => notify(t(`Soft check sent to ${l.name}`, `أُرسل فحص مبدئي إلى ${l.name}`))}
              >
                {t("Choose this lender", "اختر هذا الممول")}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="panel orders">
        <div className="panel-head">
          <h2>{t("My orders", "طلباتي")}</h2>
          <span className="muted small">
            {orders.length
              ? t(`${orders.length} active`, `${orders.length} نشط`)
              : t("Nothing yet", "لا شيء بعد")}
          </span>
        </div>

        {orders.length === 0 ? (
          <div className="empty slim">
            <h3>{t("No orders yet", "لا توجد طلبات بعد")}</h3>
            <p className="muted">
              {t(
                "Reserve a car for $500 and it appears here with its paperwork and delivery date.",
                "احجز سيارة بـ 500 دولار وتظهر هنا مع أوراقها وتاريخ التسليم.",
              )}
            </p>
            <Link className="btn btn-primary" to="/buy">
              {t("Find a car", "ابحث عن سيارة")}
            </Link>
          </div>
        ) : (
          <div className="order-list">
            {orders.map((o) => {
              const oc = carBySlug(o.slug);
              const step = ["Reserved", "Paperwork", "Delivery"].indexOf(o.status);
              return (
                <article className="order" key={o.id}>
                  <div className="order-head">
                    <div>
                      <span className="mono muted small">{o.id}</span>
                      <h3>
                        {oc?.brand} {oc?.model}
                      </h3>
                    </div>
                    <span className="badge new">{o.status}</span>
                  </div>
                  <div className="order-steps">
                    {["Reserved", "Paperwork", "Delivery"].map((s, i) => (
                      <div key={s} className={i <= step ? "done" : ""}>
                        <span className="pip" />
                        <span>{s}</span>
                      </div>
                    ))}
                  </div>
                  <div className="order-meta">
                    <div>
                      <span className="muted small">{t("Deposit paid", "العربون المدفوع")}</span>
                      <strong>{money(o.deposit)}</strong>
                    </div>
                    <div>
                      <span className="muted small">{t("Monthly", "شهري")}</span>
                      <strong>
                        {money(o.monthly, true)} · {o.months} {t("mo", "شهر")}
                      </strong>
                    </div>
                    <div>
                      <span className="muted small">{t("Placed", "أُنشئ")}</span>
                      <strong>{shortDate(o.placed)}</strong>
                    </div>
                    <div>
                      <span className="muted small">{t("Delivery", "التسليم")}</span>
                      <strong>
                        {step >= 2
                          ? t("Scheduled", "مجدول")
                          : monthName(new Date(Date.now() + 14 * 864e5).toISOString())}
                      </strong>
                    </div>
                  </div>
                  <div className="order-actions">
                    {o.status !== "Delivery" && (
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => advanceOrder(o.id)}
                      >
                        {t("Continue paperwork", "متابعة الأوراق")}
                      </button>
                    )}
                    <button
                      type="button"
                      className="link-under"
                      onClick={() => {
                        cancelOrder(o.id);
                        notify(t("Order cancelled, deposit refunded", "أُلغي الطلب، وُرد العربون"));
                      }}
                    >
                      {t("Cancel order", "إلغاء الطلب")}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
