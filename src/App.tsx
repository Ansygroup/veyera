import { lazy, Suspense, useEffect } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { Header, BottomNav, Footer } from "./components/Chrome";
import ScrollToTop from "./components/ScrollToTop";
import ErrorBoundary from "./components/ErrorBoundary";
import Home from "./pages/Home";
import Concierge from "./components/Concierge";
import { useStore } from "./store";
import { applyMeta, metaForPath } from "./lib/meta";
import { useI18n } from "./lib/i18n";

const Inventory = lazy(() => import("./pages/Inventory"));
const CarDetail = lazy(() => import("./pages/CarDetail"));
const Saved = lazy(() =>
  import("./pages/Saved").then((m) => ({ default: m.Saved })),
);
const Compare = lazy(() =>
  import("./pages/Saved").then((m) => ({ default: m.Compare })),
);
const Finance = lazy(() => import("./pages/Finance"));
const Pro = lazy(() => import("./pages/Pro"));
const Drives = lazy(() => import("./pages/Drives"));
const Settings = lazy(() => import("./pages/Settings"));
const Help = lazy(() => import("./pages/Help"));
const Sell = lazy(() => import("./pages/Sell"));

function Toast() {
  const { toast } = useStore();
  return (
    <div className={`toast ${toast ? "show" : ""}`} aria-live="polite" role="status">
      {toast}
    </div>
  );
}

function NotFound() {
  const { t } = useI18n();
  return (
    <div className="page notfound">
      <p className="eyebrow">404</p>
      <h1 className="display-sm">{t("This road goes nowhere.", "هذا الطريق لا يؤدي إلى مكان.")}</h1>
      <p className="muted">
        {t(
          "The page you followed is not part of the showroom. The inventory is a good place to start again.",
          "الصفحة التي تبحث عنها ليست جزءًا من المعرض. ابدأ من جديد من قائمة السيارات.",
        )}
      </p>
      <Link className="btn btn-primary" to="/buy">
        {t("Back to inventory", "العودة إلى المعرض")}
      </Link>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const { t } = useI18n();

  useEffect(() => {
    applyMeta(metaForPath(location.pathname));
  }, [location.pathname]);

  return (
    <>
      <a className="skip" href="#main">
        {t("Skip to content", "تخطَّ إلى المحتوى")}
      </a>
      <ScrollToTop />
      <Header />
      <main id="main">
        <div className="route" key={location.pathname}>
          <ErrorBoundary key={location.pathname}>
            <Suspense
              fallback={
                <div className="route-loading" role="status" aria-label={t("Loading page", "جارٍ تحميل الصفحة")}>
                  <span />
                </div>
              }
            >
              <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/buy" element={<Inventory />} />
            <Route path="/buy/:tab" element={<Inventory />} />
            <Route path="/car/:slug" element={<CarDetail />} />
            <Route path="/saved" element={<Saved />} />
            <Route path="/saved/compare" element={<Compare />} />
            <Route path="/finance" element={<Finance />} />
            <Route path="/finance/calculator" element={<Finance />} />
            <Route path="/finance/offers" element={<Finance />} />
            <Route path="/finance/orders" element={<Finance />} />
            <Route path="/pro" element={<Pro />} />
            <Route path="/drives" element={<Drives />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/help" element={<Help />} />
            <Route path="/sell" element={<Sell />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>
      <Footer />
      <BottomNav />
      <Concierge />
      <Toast />
    </>
  );
}
