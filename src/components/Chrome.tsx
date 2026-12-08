import { Link, NavLink } from "react-router-dom";
import { useStore } from "../store";
import { CARS } from "../data/cars";
import { useI18n } from "../lib/i18n";

export function Header() {
  const { prefs, saved, compare } = useStore();
  const { t, lang, setLang } = useI18n();
  const links = [
    { to: "/buy", label: t("Buy car", "شراء سيارة") },
    { to: "/finance", label: t("Finance", "التمويل") },
    { to: "/pro", label: "Pro" },
  ];

  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" className="brand" aria-label={t("Veyra home", "الصفحة الرئيسية لفييرا")}>
          <span className="brand-mark" aria-hidden="true" />
          Veyra
        </Link>

        <nav className="nav" aria-label={t("Main", "الرئيسية")}>
          {links.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="header-right">
          <div className="lang-switch" role="group" aria-label={t("Language", "اللغة")}>
            <button
              type="button"
              className={lang === "en" ? "on" : ""}
              onClick={() => setLang("en")}
              aria-pressed={lang === "en"}
            >
              EN
            </button>
            <button
              type="button"
              className={lang === "ar" ? "on" : ""}
              onClick={() => setLang("ar")}
              aria-pressed={lang === "ar"}
              lang="ar"
            >
              ع
            </button>
          </div>
          <button
            type="button"
            className="icon-btn vc-open"
            aria-label={t("Ask Veyra, the AI concierge", "اسأل فييرا، المساعد الذكي")}
            title={t("Ask the AI concierge (⌘K)", "اسأل المساعد الذكي (⌘K)")}
            onClick={() => window.dispatchEvent(new Event("veyra:concierge"))}
          >
            <SparkIcon />
          </button>
          <Link className="loc" to="/settings">
            <span className="loc-dot" />
            <span className="loc-label">{t("Your location", "موقعك")}</span>
            <strong>{prefs.location.split(",")[0]}</strong>
          </Link>
          <Link
            className="icon-btn"
            to="/saved"
            aria-label={t(`Saved cars: ${saved.length}`, `السيارات المحفوظة: ${saved.length}`)}
          >
            <HeartIcon />
            {saved.length > 0 && <span className="count">{saved.length}</span>}
          </Link>
          <Link
            className="icon-btn"
            to="/drives"
            aria-label={t("Test drives", "تجارب القيادة")}
          >
            <CalendarIcon />
          </Link>
          <Link className="avatar" to="/settings" aria-label={t("Settings", "الإعدادات")}>
            <span>{initialsOf(prefs.name)}</span>
            <em>{compare.length} MF</em>
          </Link>
        </div>
      </div>
      <div className="header-strip">
        <div className="header-strip-inner">
          <span className="strip-brand">Veyra</span>
          <span className="strip-meta">
            {t(
              `${CARS.length} cars · checked and photographed`,
              `${CARS.length} سيارة · مفحوصة ومصوّرة`,
            )}
          </span>
          <Link to="/buy" className="strip-link">
            {t("Browse inventory", "تصفّح المعرض")}
          </Link>
        </div>
      </div>
    </header>
  );
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M12 3.5l1.7 4.6 4.6 1.7-4.6 1.7L12 16.1l-1.7-4.6L5.7 9.8l4.6-1.7L12 3.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function BottomNav() {
  const { saved } = useStore();
  const { t } = useI18n();
  const items = [
    { to: "/", label: t("Home", "الرئيسية"), icon: <HomeIcon />, end: true },
    { to: "/buy", label: t("Cars", "السيارات"), icon: <GridIcon /> },
    { to: "/saved", label: t("Saved", "المحفوظة"), icon: <HeartIcon />, badge: saved.length },
    { to: "/finance", label: t("Finance", "التمويل"), icon: <CalcIcon /> },
    { to: "/settings", label: t("More", "المزيد"), icon: <DotsIcon /> },
  ];
  return (
    <nav className="bottom-nav" aria-label={t("Mobile", "الجوال")}>
      {items.map((i) => (
        <NavLink
          key={i.to}
          to={i.to}
          end={i.end}
          className={({ isActive }) => (isActive ? "active" : "")}
        >
          <span className="bn-icon">
            {i.icon}
            {i.badge ? <span className="count">{i.badge}</span> : null}
          </span>
          <span>{i.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <span className="brand">Veyra</span>
          <p>
            {t(
              "A calmer way to buy a car. Every listing is inspected, priced in the open and delivered with a 7-day money-back guarantee.",
              "طريقة أهدأ لشراء سيارة. كل سيارة مفحوصة، وبسعر معلن، وتُسلَّم مع ضمان استرجاع خلال 7 أيام.",
            )}
          </p>
          <div className="footer-loc">
            <strong>Front Range Motors</strong>
            <span>{t("Denver, Colorado · Open until 19:00", "دنفر، كولورادو · مفتوح حتى 19:00")}</span>
          </div>
        </div>
        <div className="footer-cols">
          <div>
            <h4>{t("Shop", "التسوق")}</h4>
            <Link to="/buy">{t("All cars", "كل السيارات")}</Link>
            <Link to="/buy?fuel=electric">{t("Electric", "كهربائية")}</Link>
            <Link to="/buy?max=30000">{t("Under $30k", "أقل من 30 ألف $")}</Link>
            <Link to="/saved/compare">{t("Compare", "المقارنة")}</Link>
            <Link to="/sell">{t("Sell or trade in", "البيع أو الاستبدال")}</Link>
          </div>
          <div>
            <h4>{t("Buying", "الشراء")}</h4>
            <Link to="/finance/calculator">{t("Payment calculator", "حاسبة الأقساط")}</Link>
            <Link to="/finance/offers">{t("Lender offers", "عروض الممولين")}</Link>
            <Link to="/finance/orders">{t("My orders", "طلباتي")}</Link>
            <Link to="/drives">{t("Test drives", "تجارب القيادة")}</Link>
          </div>
          <div>
            <h4>Veyra</h4>
            <Link to="/pro">{t("Veyra Pro", "فييرا برو")}</Link>
            <Link to="/help">{t("Help & FAQ", "المساعدة والأسئلة")}</Link>
            <Link to="/settings">{t("Settings", "الإعدادات")}</Link>
            <Link to="/settings">{t("Your location", "موقعك")}</Link>
          </div>
        </div>
      </div>
      <div className="footer-legal">
        <span>
          © {new Date().getFullYear()} Veyra Showroom. {t("A demo experience.", "تجربة تجريبية.")}
        </span>
        <span>
          {t(
            "Prices are sample data. Finance figures are illustrative, not an offer of credit.",
            "الأسعار بيانات تجريبية. أرقام التمويل توضيحية وليست عرض تمويل.",
          )}
        </span>
      </div>
    </footer>
  );
}

const initialsOf = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

export function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        d="M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.65A4 4 0 0 1 19 11c0 4.65-7 9-7 9Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <rect
        x="3.5"
        y="5"
        width="17"
        height="15"
        rx="2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
      <path
        d="M4 11.5 12 5l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
      <rect x="4" y="4" width="7" height="7" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13" y="4" width="7" height="7" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="4" y="13" width="7" height="7" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="13" y="13" width="7" height="7" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function CalcIcon() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
      <rect x="5" y="3" width="14" height="18" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 7.5h8M8 12h2m3 0h3M8 16.5h2m3 0h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function DotsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
      <circle cx="6" cy="12" r="1.7" fill="currentColor" />
      <circle cx="12" cy="12" r="1.7" fill="currentColor" />
      <circle cx="18" cy="12" r="1.7" fill="currentColor" />
    </svg>
  );
}
