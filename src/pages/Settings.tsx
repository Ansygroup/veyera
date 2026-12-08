import { Link } from "react-router-dom";
import { CARS } from "../data/cars";
import { useStore } from "../store";
import { useI18n } from "../lib/i18n";

const LOCATIONS = [
  "Denver, CO",
  "Boulder, CO",
  "Fort Collins, CO",
  "Colorado Springs, CO",
  "Salt Lake City, UT",
];

export default function Settings() {
  const {
    prefs,
    setPrefs,
    saved,
    compare,
    drives,
    orders,
    pro,
    reset,
    notify,
  } = useStore();
  const { t, lang, setLang } = useI18n();

  return (
    <div className="page settings">
      <header className="page-head">
        <p className="eyebrow">{t("Account", "الحساب")}</p>
        <h1 className="display-sm">{t("Settings", "الإعدادات")}</h1>
        <p className="section-sub">
          {t(
            "Your location sets the inventory radius and the delivery estimate.",
            "موقعك يحدد نطاق المخزون وتقدير التسليم.",
          )}
        </p>
      </header>

      <div className="settings-layout">
        <section className="panel">
          <div className="panel-head">
            <h2>{t("Profile", "الملف الشخصي")}</h2>
            <span className="muted small">{pro ? t("Pro member", "عضو Pro") : t("Free account", "حساب مجاني")}</span>
          </div>
          <label className="field">
            <span>{t("Name", "الاسم")}</span>
            <input
              value={prefs.name}
              onChange={(e) => setPrefs({ name: e.target.value })}
              onBlur={() => notify(t("Profile saved", "تم حفظ الملف"))}
            />
          </label>
          <label className="field">
            <span>{t("Your location", "موقعك")}</span>
            <select
              value={prefs.location}
              onChange={(e) => {
                setPrefs({ location: e.target.value });
                notify(t(`Showing cars near ${e.target.value}`, `عرض سيارات قرب ${e.target.value}`));
              }}
            >
              {LOCATIONS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>

          <div className="field">
            <span>{t("Distance units", "وحدات المسافة")}</span>
            <div className="seg">
              {(["km", "mi"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  className={prefs.units === u ? "on" : ""}
                  aria-pressed={prefs.units === u}
                  onClick={() => setPrefs({ units: u })}
                >
                  {u === "km" ? t("Kilometres", "كيلومترات") : t("Miles", "أميال")}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span>{t("Language", "اللغة")}</span>
            <div className="seg">
              <button
                type="button"
                className={lang === "en" ? "on" : ""}
                aria-pressed={lang === "en"}
                onClick={() => setLang("en")}
              >
                English
              </button>
              <button
                type="button"
                className={lang === "ar" ? "on" : ""}
                aria-pressed={lang === "ar"}
                onClick={() => setLang("ar")}
                lang="ar"
              >
                العربية
              </button>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>{t("Notifications", "الإشعارات")}</h2>
          </div>
          <label className="switch-row">
            <div>
              <strong>{t("Price alerts", "تنبيهات الأسعار")}</strong>
              <span className="muted small">
                {t("Tell me when a saved car drops in price.", "أخبرني عندما تنخفض سيارة محفوظة في السعر.")}
              </span>
            </div>
            <input
              type="checkbox"
              checked={prefs.priceAlerts}
              onChange={(e) => setPrefs({ priceAlerts: e.target.checked })}
            />
          </label>
          <label className="switch-row">
            <div>
              <strong>{t("Weekly digest", "ملخص أسبوعي")}</strong>
              <span className="muted small">
                {t("New arrivals every Thursday, nothing else.", "الوافدات الجديدة كل خميس، لا شيء آخر.")}
              </span>
            </div>
            <input
              type="checkbox"
              checked={prefs.weeklyDigest}
              onChange={(e) => setPrefs({ weeklyDigest: e.target.checked })}
            />
          </label>

          <div className="settings-stats">
            <div>
              <span className="muted small">{t("Saved", "المحفوظة")}</span>
              <strong>{saved.length}</strong>
            </div>
            <div>
              <span className="muted small">{t("Comparing", "المقارنة")}</span>
              <strong>{compare.length}</strong>
            </div>
            <div>
              <span className="muted small">{t("Test drives", "تجارب القيادة")}</span>
              <strong>{drives.length}</strong>
            </div>
            <div>
              <span className="muted small">{t("Orders", "الطلبات")}</span>
              <strong>{orders.length}</strong>
            </div>
          </div>
        </section>

        <section className="panel danger">
          <div className="panel-head">
            <h2>{t("Demo data", "بيانات تجريبية")}</h2>
          </div>
          <p className="muted">
            {t(
              `This showroom is a demo: ${CARS.length} cars, sample prices and illustrative finance. Everything you save lives in this browser only.`,
              `هذا المعرض تجريبي: ${CARS.length} سيارة، أسعار تجريبية وتمويل توضيحي. كل ما تحفظه يبقى في هذا المتصفح فقط.`,
            )}
          </p>
          <div className="danger-row">
            <Link className="btn btn-ghost" to="/help">
              {t("Help & FAQ", "المساعدة والأسئلة")}
            </Link>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                reset();
                notify(t("Demo data restored", "استُعيدت البيانات التجريبية"));
              }}
            >
              {t("Reset saved cars and orders", "إعادة تعيين المحفوظة والطلبات")}
            </button>
            <span className="muted small">
              {t("Restores the original demo shortlist.", "يستعيد قائمة التجربة الأصلية.")}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
