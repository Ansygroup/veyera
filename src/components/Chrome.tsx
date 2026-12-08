import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useI18n } from "../lib/i18n";
import { isDealerSignedIn } from "../lib/dealerSession";

export function Header() {
  const { t, lang, setLang } = useI18n();
  const [signedIn] = useState(() => isDealerSignedIn());
  const links = [
    { to: "/cars", label: t("Cars", "السيارات") },
    signedIn
      ? { to: "/dashboard", label: t("Dashboard", "لوحة التحكم") }
      : { to: "/signup", label: t("List your showroom", "أضف معرضك") },
  ];

  return (
    <header className="header">
      <div className="header-inner">
        <Link to="/" className="brand" aria-label={t("Veyera home", "الصفحة الرئيسية لفييرا")}>
          <span className="brand-mark" aria-hidden="true" />
          Veyera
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
            aria-label={t("Ask Veyera, the AI concierge", "اسأل فييرا، المساعد الذكي")}
            title={t("Ask the AI concierge (⌘K)", "اسأل المساعد الذكي (⌘K)")}
            onClick={() => window.dispatchEvent(new Event("veyra:concierge"))}
          >
            <SparkIcon />
          </button>
        </div>
      </div>
      <div className="header-strip">
        <div className="header-strip-inner">
          <span className="strip-brand">Veyera</span>
          <span className="strip-meta">
            {t("Live demo · sample inventory", "نسخة تجريبية · مخزون نموذجي")}
          </span>
          <Link to="/#stock" className="strip-link">
            {t("Browse stock", "تصفّح المخزون")}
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
  const { t } = useI18n();
  const items = [
    { to: "/", label: t("Home", "الرئيسية"), icon: <HomeIcon />, end: true },
    { to: "/#stock", label: t("Cars", "السيارات"), icon: <GridIcon /> },
    { to: "/dealer/register", label: t("List yours", "أضف معرضك"), icon: <DotsIcon /> },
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
          <span className="brand">Veyera</span>
          <p>
            {t(
              "Your showroom page on one link, and your buyers' enquiries on WhatsApp.",
              "صفحة معرضك على لينك واحد، واستفسارات مشتريك على واتساب.",
            )}
          </p>
        </div>
        <nav className="footer-links" aria-label={t("Footer", "روابط")}>
          <Link to="/">{t("Home", "الرئيسية")}</Link>
          <Link to="/cars">{t("Cars", "العربيات")}</Link>
          <Link to="/login">{t("Sign in", "دخول")}</Link>
          <Link to="/signup">{t("Open a showroom", "افتح معرض")}</Link>
        </nav>
      </div>
      <div className="footer-legal">
        <span>© 2026 Veyera</span>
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


function DotsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true">
      <circle cx="6" cy="12" r="1.7" fill="currentColor" />
      <circle cx="12" cy="12" r="1.7" fill="currentColor" />
      <circle cx="18" cy="12" r="1.7" fill="currentColor" />
    </svg>
  );
}
