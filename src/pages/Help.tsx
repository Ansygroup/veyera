import { Link } from "react-router-dom";
import { useI18n } from "../lib/i18n";

const FAQ = (t: (en: string, ar: string) => string) => [
  {
    q: t("What does the 140-point check cover?", "ماذا يشمل فحص 140 نقطة؟"),
    a: t(
      "Bodywork and paint thickness, every panel gap, brakes, tyres, suspension, fluids, battery health on electrics, diagnostic fault codes and a road test of at least 24 km. Anything that fails is fixed before the car is listed, and the report is attached to the listing.",
      "الهيكل وسُمك الطلاء، كل فجوات الألواح، الفرامل، الإطارات، التعليق، السوائل، صحة البطارية في الكهربائيات، رموز الأخطاء، واختبار طريق 24 كم على الأقل. أي فشل يُصلح قبل الإدراج، ويُرفق التقرير بالإعلان.",
    ),
  },
  {
    q: t("Can I return a car after delivery?", "هل يمكنني إرجاع سيارة بعد التسليم؟"),
    a: t(
      "Yes. You have 7 days or 400 km, whichever comes first, to change your mind. We collect the car and refund the full amount including delivery. The only deduction is for damage beyond normal use.",
      "نعم. لديك 7 أيام أو 400 كم، أيهما أولاً، لتغيير رأيك. نستلم السيارة ون refund المبلغ كاملًا شاملًا التسليم. الخصم الوحيد للضرر خارج الاستخدام المعتاد.",
    ),
  },
  {
    q: t("How does delivery work?", "كيف يعمل التسليم؟"),
    a: t(
      "Covered transport to your door is free within 100 km of the Denver hub, and $250 beyond that. We photograph the car on the truck and again on arrival, and you get a two-hour window the day before.",
      "النقل المغلق إلى بابك مجاني داخل 100 كم من مركز دنفر، و250 دولار beyond. نصور السيارة على الشاحنة وعند الوصول، وتحصل على نافذة ساعتين في اليوم السابق.",
    ),
  },
  {
    q: t("Is the monthly payment a real offer?", "هل القسط الشهري عرض حقيقي؟"),
    a: t(
      "No. The calculator uses the best available APR for the amount and term you choose, so you can compare plans honestly. A lender confirms the actual rate with a soft check, which never affects your credit score.",
      "لا. تستخدم الحاسبة أفضل فائدة متاحة للمبلغ والمدة اللذين تختارهما، لمقارنة الخطط بصدق. يؤكد الممول السعر الفعلي بفحص مبدئي، لا يؤثر على سجل الائتمان.",
    ),
  },
  {
    q: t("What if the car is still under warranty?", "ماذا لو كانت السيارة لا تزال تحت الضمان؟"),
    a: t(
      "The remaining manufacturer warranty transfers to you automatically. Every car also leaves with a 12-month Veyera mechanical guarantee covering engine, gearbox and drivetrain.",
      "ضمان الصانع المتبقي ينتقل إليك تلقائيًا. كل سيارة تغادر أيضًا مع ضمان فييرا الميكانيكي 12 شهرًا يغطي المحرك وناقل الحركة ونظام الدفع.",
    ),
  },
  {
    q: t("Can I sell my car to you?", "هل يمكنني بيع سيارتي لكم؟"),
    a: t(
      "Yes. Book a 20-minute appraisal at the Denver hub and we make an offer the same day. If you buy from us within 30 days, we add $500 to the trade-in value.",
      "نعم. احجز تقييم 20 دقيقة في مركز دنفر ونقدم عرضًا في نفس اليوم. إذا اشتريت منا خلال 30 يومًا، نضيف 500 دولار لقيمة الاستبدال.",
    ),
  },
];

export default function Help() {
  const { t } = useI18n();
  const faq = FAQ(t);

  return (
    <div className="page help">
      <header className="page-head">
        <p className="eyebrow">{t("Help centre", "مركز المساعدة")}</p>
        <h1 className="display-sm">{t("Questions, answered.", "أسئلة، بردود.")}</h1>
        <p className="section-sub">
          {t(
            "Everything about checks, delivery, returns and money. If it is not here, a person will answer within one working day.",
            "كل شيء عن الفحوصات والتسليم والمرتجعات والأموال. إذا لم يكن هنا، سيجيب شخص خلال يوم عمل واحد.",
          )}
        </p>
      </header>

      <div className="help-cards">
        {[
          {
            t: t("Delivery", "التسليم"),
            d: t("Free within 100 km of Denver, covered transport, two-hour window.", "مجاني داخل 100 كم من دنفر، نقل مغلق، نافذة ساعتين."),
            to: "/buy",
            cta: t("See inventory", "عرض المعرض"),
          },
          {
            t: t("Returns", "المرتجعات"),
            d: t("7 days or 400 km. We collect it and refund in full.", "7 أيام أو 400 كم. نستلمها ون refund كاملًا."),
            to: "/finance/orders",
            cta: t("Your orders", "طلباتك"),
          },
          {
            t: t("Finance", "التمويل"),
            d: t("Four lenders, soft checks only, no score impact.", "أربعة ممولين، فحوصات مبدئية فقط، بلا أثر على السجل."),
            to: "/finance/offers",
            cta: t("Compare offers", "قارن العروض"),
          },
          {
            t: t("Pro", "Pro"),
            d: t("Price alerts, history reports and 48-hour holds.", "تنبيهات أسعار، تقارير تاريخ، وحجوزات 48 ساعة."),
            to: "/pro",
            cta: t("What Pro adds", "ماذا يضيف Pro"),
          },
        ].map((c) => (
          <article className="help-card" key={c.t}>
            <h3>{c.t}</h3>
            <p className="muted small">{c.d}</p>
            <Link className="link-more" to={c.to}>
              {c.cta} →
            </Link>
          </article>
        ))}
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>{t("Frequently asked", "الأسئلة الشائعة")}</h2>
          <span className="muted small">{t(`${faq.length} answers`, `${faq.length} إجابات`)}</span>
        </div>
        <div className="faq">
          {faq.map((f, i) => (
            <details key={f.q} open={i === 0}>
              <summary>
                <span>{f.q}</span>
                <span className="faq-plus" aria-hidden="true" />
              </summary>
              <p className="muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="panel contact">
        <div>
          <h2 className="section-title">{t("Talk to someone", "تحدث إلى شخص")}</h2>
          <p className="section-sub">
            {t(
              "Weekdays 08:00–20:00, weekends 09:00–17:00 (Mountain time). A named advisor picks up — no queue, no script.",
              "أيام الأسبوع 08:00–20:00، عطلة نهاية الأسبوع 09:00–17:00 (التوقيت الجبلي). مستشار مسمى يجيب — بلا طابور ولا نص.",
            )}
          </p>
        </div>
        <div className="contact-rows">
          <a href="tel:+13035550142">
            <span className="muted small">{t("Call", "اتصل")}</span>
            <strong>+1 303 555 0142</strong>
          </a>
          <a href="mailto:hello@veyra.example">
            <span className="muted small">{t("Email", "بريد")}</span>
            <strong>hello@veyra.example</strong>
          </a>
          <div>
            <span className="muted small">{t("Visit", "زرنا")}</span>
            <strong>1420 Blake St, Denver, CO</strong>
          </div>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => window.dispatchEvent(new Event("veyra:concierge"))}
        >
          {t("Ask the AI concierge", "اسأل المساعد الذكي")}
        </button>
      </section>
    </div>
  );
}
