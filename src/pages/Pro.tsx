import { Link } from "react-router-dom";
import { useStore } from "../store";
import { useI18n } from "../lib/i18n";

const FEATURES = (t: (en: string, ar: string) => string) => [
  {
    t: t("Price alerts that mean something", "تنبيهات أسعار ذات معنى"),
    d: t(
      "We watch the exact trim you saved and tell you when the asking price drops, not when the market moved 0.2 percent.",
      "نراقب النسخة المحفوظة بالضبط ونخبرك عندما ينخفض السعر المطلوب، وليس عندما يتحرك السوق 0.2%.",
    ),
  },
  {
    t: t("Full history, before you drive", "التاريخ كامل، قبل القيادة"),
    d: t(
      "Owners, accidents, odometer checks and service gaps — pulled and summarised in plain English.",
      "المالكون، الحوادث، فحوصات العداد وفجوات الخدمة — مُستخرجة ومُلخصة.",
    ),
  },
  {
    t: t("Unlimited lender offers", "عروض ممولين غير محدودة"),
    d: t(
      "Compare four lenders as often as you like, with soft checks only. No score impact, no calls.",
      "قارن أربعة ممولين متى شئت، بفحوصات مبدئية فقط. بلا أثر على السجل، بلا مكالمات.",
    ),
  },
  {
    t: t("48-hour holds", "حجوزات 48 ساعة"),
    d: t("Put any car on hold for two days while you decide. Free, and nobody else can reserve it.", "ضع أي سيارة في الانتظار ليومين أثناء قرارك. مجاني، ولا يمكن لأحد آخر حجزها."),
  },
  {
    t: t("Delivery anywhere in Colorado", "التسليم في أي مكان في كولورادو"),
    d: t("Free covered transport across the Front Range, and a $250 credit beyond it.", "نقل مغلق مجاني عبر Front Range، ورصيد 250 دولار beyond it."),
  },
  {
    t: t("A human on the phone", "إنسان على الهاتف"),
    d: t(
      "A named advisor who knows your shortlist. Weekdays until 20:00, weekends until 17:00.",
      "مستشار مسمى يعرف قائمتك المختارة. أيام الأسبوع حتى 20:00، عطلة نهاية الأسبوع حتى 17:00.",
    ),
  },
];

export default function Pro() {
  const { pro, setPro, notify } = useStore();
  const { t } = useI18n();
  const features = FEATURES(t);

  return (
    <div className="page pro">
      <header className="pro-hero">
        <p className="eyebrow">{t("Veyera Pro", "فييرا برو")}</p>
        <h1 className="display">{t("Decide slower.", "قرر بهدوء.")}</h1>
        <p className="section-sub">
          {t(
            "The inventory is the same. Pro buys you time, information and a person who picks up the phone — for the two weeks when a car is the most expensive decision in the house.",
            "المخزون هو نفسه. Pro يمنحك الوقت، والمعلومات، وشخصًا يجيب على الهاتف — للأسبوعين التي تكون فيهما السيارة أغلى قرار في المنزل.",
          )}
        </p>
        <div className="pro-price">
          <strong>$9</strong>
          <span>
            {t("per month", "شهريًا")}
            <br />
            {t("cancel any time", "ألغِ في أي وقت")}
          </span>
        </div>
        <div className="hero-actions">
          <button
            type="button"
            className={`btn ${pro ? "btn-ghost" : "btn-primary"}`}
            onClick={() => {
              setPro(!pro);
              notify(pro ? t("Pro cancelled — no further charges", "أُلغي Pro — لا charges إضافية") : t("Pro active. Welcome in.", "Pro نشط. مرحبًا."));
            }}
          >
            {pro
              ? t("You are on Pro — cancel", "أنت على Pro — ألغِ")
              : t("Start 14 days free", "ابدأ 14 يومًا مجانًا")}
          </button>
          <Link className="btn btn-ghost" to="/buy">
            {t("Keep browsing for free", "تابع التصفح مجانًا")}
          </Link>
        </div>
        {pro && (
          <p className="pro-active">
            {t("Pro is active on this device. Price alerts are on.", "Pro نشط على هذا الجهاز. تنبيهات الأسعار مفعّلة.")}
          </p>
        )}
      </header>

      <section className="panel pro-features">
        {features.map((f) => (
          <div className="pro-feature" key={f.t}>
            <span className="tick" aria-hidden="true">
              ✓
            </span>
            <div>
              <h3>{f.t}</h3>
              <p className="muted">{f.d}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>{t("Free vs Pro", "مجاني vs Pro")}</h2>
          <span className="muted small">{t("Same cars, same prices", "نفس السيارات، نفس الأسعار")}</span>
        </div>
        <div className="compare-scroll">
          <table className="compare-table plan-table">
            <thead>
              <tr>
                <th>{t("What you get", "ما تحصل عليه")}</th>
                <th>{t("Free", "مجاني")}</th>
                <th>{t("Pro · $9/mo", "Pro · 9 $/شهر")}</th>
              </tr>
            </thead>
            <tbody>
              {[
                [t("Full inventory and photos", "المخزون والصور كامل"), "Yes", "Yes"],
                [t("Payment calculator", "حاسبة الأقساط"), "Yes", "Yes"],
                [t("Saved cars", "السيارات المحفوظة"), "Unlimited", "Unlimited"],
                [t("Price alerts", "تنبيهات الأسعار"), "Weekly digest", "Instant, per car"],
                [t("History reports", "تقارير التاريخ"), "1 per month", "Unlimited"],
                [t("Lender offers", "عروض الممولين"), "1 per car", "Unlimited"],
                [t("48-hour holds", "حجوزات 48 ساعة"), "—", "Unlimited"],
                [t("Delivery", "التسليم"), "First 100 km free", "Colorado, free"],
                [t("Advisor", "المستشار"), "—", "Named, direct line"],
              ].map(([a, b, c]) => (
                <tr key={a}>
                  <th>{a}</th>
                  <td>{b}</td>
                  <td className={c !== "—" ? "yes" : ""}>{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="pro-band alt">
        <div>
          <h2 className="section-title">{t("Still not sure?", "لا تزال غير متأكد؟")}</h2>
          <p className="section-sub">
            {t(
              "Book a test drive first. If you buy within 30 days, the $9 comes off the car.",
              "احجز تجربة قيادة أولًا. إذا اشتريت خلال 30 يومًا، يُخصم 9 $ من السيارة.",
            )}
          </p>
        </div>
        <Link className="btn btn-light" to="/drives">
          {t("Book a test drive", "احجز تجربة قيادة")}
        </Link>
      </section>
    </div>
  );
}
