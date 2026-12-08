import { Link } from "react-router-dom";
import { useI18n } from "../lib/i18n";

export default function Home() {
  const { t } = useI18n();

  return (
    <div className="page mkp">
      <section className="mkp-hero">
        <div className="mkp-copy">
          <p className="eyebrow">{t("For car showrooms", "للمعارض")}</p>
          <h1 className="display">
            {t("Your whole stock on one page. Send the link.", "كل مخزونك على صفحة واحدة. ابعت اللينك.")}
          </h1>
          <p className="mkp-lede">
            {t(
              "Your cars, your photos, your prices. One fast page your buyers can open on their phone.",
              "عربياتك، صورك، أسعارك. صفحة سريعة المشتري يفتحها من تليفونه.",
            )}
          </p>
          <div className="mkp-actions">
            <Link className="btn btn-primary" to="/signup">
              {t("Open your showroom", "افتح معرضك")}
            </Link>
            <Link className="btn btn-ghost" to="/cars">
              {t("See the cars", "شوف العربيات")}
            </Link>
          </div>
          <p className="mkp-price">
            {t(
              "One-time build: $5,000. The first five showrooms this month get it for $1,500. Then $29 a month for hosting, updates and support.",
              "التأسيس مرة واحدة: ٥٠٠٠ دولار. وأول خمس معارض الشهر ده بـ١٥٠٠ دولار. وبعدها ٢٩ دولار في الشهر.",
            )}
          </p>
          <p className="mkp-price-note">
            {t(
              "The $5,000 is a complete site built around your own stock and branding, not a stock theme: your own branding and colours, your whole stock on every page, inventory that updates itself from your own list, a chat that answers buyers and takes their number, and every car on its own page that previews well on WhatsApp. The monthly $29 covers hosting, updates and support.",
              "الـ٥٠٠٠ دولار دي موقع كامل مبني على مخزونك وعلامتك، مش ثيم جاهز: علامتك وألوانك، كل مخزونك على كل الصفحات، مخزون بيحدّث نفسه من لستتك، شات بيرد على المشتري وبياخد رقمه، وكل عربية ليها صفحتها اللي تتبعت على واتساب. والـ٢٩ دولار شهريًا بتغطي الاستضافة والتحديث والدعم.",
            )}
          </p>
        </div>

        <div className="mkp-card-wrap">
          <div className="mkp-card" role="img" aria-label={t("The enquiry card a showroom sees", "كارت الاستفسار اللي المعرض بيشوفه")}>
            <p className="mkp-card-eyebrow">{t("Enquiry", "استفسار")}</p>
            <p className="mkp-card-name">{t("Buyer's name", "اسم المشتري")}</p>
            <p className="mkp-card-phone">+1 305 555 0142</p>
            <p className="mkp-card-msg">{t("“Is it still available? Can I see it Saturday?”", "«لسه متاحة؟ أقدر أشوفها السبت؟»")}</p>
            <p className="mkp-card-car">{t("2021 Honda Civic · 41,000 mi", "٢٠٢١ هوندا سيفيك · ٤١,٠٠٠ ميل")}</p>
            <span className="mkp-card-btn">{t("Reply on WhatsApp", "رد على واتساب")}</span>
          </div>
          <p className="mkp-card-caption">
            {t("Every “I'm interested” lands on your WhatsApp.", "كل واحد يضغط «أنا مهتم» بيوصلك على واتساب.")}
          </p>
        </div>
      </section>

      <section className="mkp-points">
        <div>
          <h2>{t("Add a car in two minutes", "ضيف عربية في دقيقتين")}</h2>
          <p>{t("Paste a list from your spreadsheet, or add one car at a time.", "الصق لستة من الشيت بتاعك، أو ضيف عربية واحدة واحدة.")}</p>
        </div>
        <div>
          <h2>{t("Every car has its own page", "كل عربية ليها صفحتها")}</h2>
          <p>{t("It previews well when you send it on WhatsApp.", "وبتظهر حلوة لما تبعتها على واتساب.")}</p>
        </div>
        <div>
          <h2>{t("Enquiries come to you", "الاستفسارات توصلك")}</h2>
          <p>{t("The buyer's number and a reply button, in your dashboard.", "رقم المشتري وزرار رد، في لوحتك.")}</p>
        </div>
      </section>
    </div>
  );
}
