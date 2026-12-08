import { lazy, Suspense, useEffect } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Header, BottomNav, Footer } from "./components/Chrome";
import ScrollToTop from "./components/ScrollToTop";
import ErrorBoundary from "./components/ErrorBoundary";
import Home from "./pages/Home";
import Concierge from "./components/Concierge";
import { useStore } from "./store";
import { applyMeta, metaForPath } from "./lib/meta";
import { useI18n } from "./lib/i18n";

const Inventory = lazy(() => import("./pages/Inventory"));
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
const DealerAuth = lazy(() => import("./pages/DealerAuth"));
const DealerDashboard = lazy(() => import("./pages/DealerDashboard"));
const DealerShowroom = lazy(() => import("./pages/DealerShowroom"));
const DealerCarPage = lazy(() => import("./pages/DealerCarPage"));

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

  // A dealer's showroom is their site, not a page inside Veyera: no platform
  // header, footer, bottom nav or chat bubble there.
  const bare = /^\/d\/[^/]+/.test(location.pathname);

  return (
    <>
      <a className="skip" href="#main">
        {t("Skip to content", "تخطَّ إلى المحتوى")}
      </a>
      <ScrollToTop />
      {bare ? null : <Header />}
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
            <Route path="/cars" element={<Inventory />} />
            <Route path="/buy/:tab" element={<Inventory />} />
            <Route path="/car/:slug" element={<Navigate to="/cars" replace />} />
            <Route path="/saved" element={<Navigate to="/cars" replace />} />
            <Route path="/saved/compare" element={<Navigate to="/cars" replace />} />
            <Route path="/finance" element={<Finance />} />
            <Route path="/finance/calculator" element={<Finance />} />
            <Route path="/finance/offers" element={<Navigate to="/cars" replace />} />
            <Route path="/finance/orders" element={<Navigate to="/cars" replace />} />
            <Route path="/pro" element={<Pro />} />
            <Route path="/drives" element={<Navigate to="/cars" replace />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/help" element={<Help />} />
            <Route path="/sell" element={<Sell />} />
            <Route path="/signup" element={<DealerAuth mode="register" />} />
            <Route path="/register" element={<DealerAuth mode="register" />} />
            <Route path="/login" element={<DealerAuth mode="login" />} />
            <Route path="/dashboard" element={<DealerDashboard />} />
            <Route path="/d/:slug" element={<DealerShowroom />} />
            <Route path="/d/:slug/car/:id" element={<DealerCarPage />} />
            <Route path="/dealer/login" element={<DealerAuth mode="login" />} />
            <Route path="/dealer/register" element={<DealerAuth mode="register" />} />
            <Route path="/dealer/dashboard" element={<DealerDashboard />} />
            <Route path="/dealer/:slug" element={<DealerShowroom />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </div>
      </main>
      {bare ? null : <Footer />}
      {bare ? null : <BottomNav />}
      {bare ? null : <Concierge />}
      <Toast />
    </>
  );
}
