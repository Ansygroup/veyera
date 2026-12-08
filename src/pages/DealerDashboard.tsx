import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ApiError,
  dealerApi,
  fmtKm,
  fmtPrice,
  type Dealer,
  type DealerCar,
  type CarStatus,
  type BrandDraft,
} from "../lib/dealerApi";
import { bodyName, fuelName, gearboxName, useI18n } from "../lib/i18n";
import { parseInventory } from "../lib/csvImport";
import { waLink, type DealerLead } from "../lib/dealerApi";
import { clearDealerSession, markDealerSignedIn } from "../lib/dealerSession";
import { statusLabel } from "../lib/carStatus";
import { carConditionLabel } from "../lib/carCondition";

const CONDITIONS = ["new", "used_excellent", "needs_work"] as const;

const FUELS = ["Petrol", "Diesel", "Hybrid", "Electric", "LPG"];
const GEARBOXES = ["Automatic", "Manual", "CVT", "Dual-clutch"];
const BODIES = ["Sedan", "SUV", "Hatchback", "Coupe", "Pickup", "Estate", "Convertible", "Van"];

type Draft = {
  make: string;
  model: string;
  year: number;
  price: number;
  mileage: number;
  fuel: string;
  gearbox: string;
  body: string;
  color: string;
  car_condition: string;
  description: string;
  status: CarStatus;
};

const emptyDraft = (): Draft => ({
  make: "",
  model: "",
  year: new Date().getFullYear(),
  price: 0,
  mileage: 0,
  fuel: "",
  gearbox: "",
  body: "",
  color: "",
  car_condition: "",
  description: "",
  status: "available",
});

const fromCar = (car: DealerCar): Draft => ({
  make: car.make,
  model: car.model,
  year: car.year,
  price: car.price,
  mileage: car.mileage,
  fuel: car.fuel || "",
  gearbox: car.gearbox || "",
  body: car.body || "",
  color: car.color,
  car_condition: car.car_condition || "",
  description: car.description,
  status: car.status,
});

export default function DealerDashboard() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [dealer, setDealer] = useState<Dealer | null>(null);
  const [cars, setCars] = useState<DealerCar[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [params] = useSearchParams();
  const isNew = params.get("new") === "1";
  const [copied, setCopied] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState("");
  const [leads, setLeads] = useState<DealerLead[]>([]);
  const [importProblems, setImportProblems] = useState<{ line: number; reason: string }[]>([]);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [brand, setBrand] = useState<BrandDraft>({
    default_lang: "",
    name: "",
    city: "",
    slug: "",
    brand_color: "",
    address: "",
    hours: "",
    whatsapp: "",
    about: "",
    map_url: "",
  });
  const [brandMsg, setBrandMsg] = useState("");
  const [brandBusy, setBrandBusy] = useState(false);

  const brandFrom = (d: Dealer): BrandDraft => ({
    default_lang: d.default_lang ?? "en",
    name: d.name,
    city: d.city ?? "",
    slug: d.slug ?? "",
    brand_color: d.brand_color ?? "",
    address: d.address ?? "",
    hours: d.hours ?? "",
    whatsapp: d.whatsapp ?? "",
    about: d.about ?? "",
    map_url: d.map_url ?? "",
  });

  const load = useCallback(async () => {
    try {
      const [{ dealer: me }, { cars: list }, { leads: leadList }] = await Promise.all([
        dealerApi.me(),
        dealerApi.cars(),
        dealerApi.leads(),
      ]);
      setDealer(me);
      setBrand((current) => (current.name || current.brand_color || current.address ? current : brandFrom(me)));
      setCars(list);
      setLeads(leadList || []);
      setError("");
      markDealerSignedIn();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        navigate("/dealer/login", { replace: true });
        return;
      }
      setError(err instanceof Error ? err.message : t("Could not load your stock", "مش قادر أحمّل مخزونك"));
    } finally {
      setLoading(false);
    }
  }, [navigate, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const startNew = () => {
    setEditing(null);
    setDraft(emptyDraft());
    setShowForm(true);
    setError("");
  };

  const startEdit = (car: DealerCar) => {
    setEditing(car.id);
    setDraft(fromCar(car));
    setShowForm(true);
    setError("");
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = { ...draft };
      if (editing) {
        const { car } = await dealerApi.updateCar(editing, payload);
        setCars((list) => list.map((c) => (c.id === car.id ? car : c)));
      } else {
        const { car } = await dealerApi.createCar(payload);
        setCars((list) => [car, ...list]);
        setEditing(car.id);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Could not save the car", "مش قادر أحفظ العربية"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (car: DealerCar) => {
    const ok = window.confirm(
      t(`Delete the ${car.year} ${car.make} ${car.model}?`, `تحذف ${car.year} ${car.make} ${car.model}؟`),
    );
    if (!ok) return;
    try {
      await dealerApi.deleteCar(car.id);
      setCars((list) => list.filter((c) => c.id !== car.id));
      if (editing === car.id) {
        setEditing(null);
        setShowForm(false);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Could not delete the car", "مش قادر أحذف العربية"));
    }
  };

  const upload = async (files: FileList | null) => {
    if (!files || !files.length || !editing) return;
    setUploading(true);
    setError("");
    try {
      const { images } = await dealerApi.uploadImages(editing, Array.from(files));
      setCars((list) =>
        list.map((c) => (c.id === editing ? { ...c, images: [...c.images, ...images] } : c)),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Could not upload the photos", "مش قادر أرفع الصور"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removeImage = async (imageId: string) => {
    if (!editing) return;
    try {
      await dealerApi.deleteImage(imageId);
      setCars((list) =>
        list.map((c) =>
          c.id === editing ? { ...c, images: c.images.filter((i) => i.id !== imageId) } : c,
        ),
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Could not remove the photo", "مش قادر أشيل الصورة"));
    }
  };


  const saveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setBrandBusy(true);
    setBrandMsg("");
    try {
      const { dealer: updated } = await dealerApi.saveBrand(brand);
      setDealer(updated);
      setBrand(brandFrom(updated));
      setBrandMsg(t("Saved. Your page shows it now.", "اتحفظ. صفحتك بتبينه دلوقتي."));
    } catch (err) {
      setBrandMsg(err instanceof ApiError ? err.message : t("Could not save", "مش قادر أحفظ"));
    } finally {
      setBrandBusy(false);
    }
  };

  const pickLogo = async (file?: File | null) => {
    if (!file) return;
    setBrandBusy(true);
    setBrandMsg("");
    try {
      const { dealer: updated } = await dealerApi.uploadLogo(file);
      setDealer(updated);
      setBrandMsg(t("Logo saved.", "الشعار اتحفظ."));
    } catch (err) {
      setBrandMsg(err instanceof ApiError ? err.message : t("Could not save the logo", "مش قادر أحفظ الشعار"));
    } finally {
      setBrandBusy(false);
    }
  };

  const dropLogo = async () => {
    setBrandBusy(true);
    setBrandMsg("");
    try {
      const { dealer: updated } = await dealerApi.removeLogo();
      setDealer(updated);
      setBrandMsg(t("Logo removed.", "الشعار اتشال."));
    } catch (err) {
      setBrandMsg(err instanceof ApiError ? err.message : t("Could not remove the logo", "مش قادر أشيل الشعار"));
    } finally {
      setBrandBusy(false);
    }
  };

  const logout = async () => {
    try {
      await dealerApi.logout();
    } finally {
      clearDealerSession();
      navigate("/login", { replace: true });
    }
  };

  const runImport = async () => {
    const parsed = parseInventory(importText);
    setImportProblems(parsed.problems);
    if (!parsed.rows.length) {
      setImportMsg(
        parsed.problems.length
          ? t("Nothing imported yet. Fix the lines below.", "مفيش حاجة اتضافت. صلّح السطور اللي تحت.")
          : t("Paste your list first.", "الصق لستتك الأول."),
      );
      return;
    }
    setImporting(true);
    setImportMsg("");
    try {
      const res = await dealerApi.importCars(parsed.rows);
      await load();
      setImportMsg(
        t(
          `Added ${res.inserted} ${res.inserted === 1 ? "car" : "cars"}.`,
          `اتضافت ${res.inserted} عربية.`,
        ),
      );
      if (!res.skipped.length) {
        setImportText("");
        setImportProblems([]);
      } else {
        setImportProblems(res.skipped);
      }
    } catch (err) {
      setImportMsg(err instanceof ApiError ? err.message : t("Import failed", "الرفع فشل"));
    } finally {
      setImporting(false);
    }
  };

  const preview = useMemo(() => (importText.trim() ? parseInventory(importText) : null), [importText]);

  const newLeads = useMemo(() => leads.filter((l) => l.status === "new").length, [leads]);

  const current = useMemo(() => cars.find((c) => c.id === editing) || null, [cars, editing]);
  const publicPath = dealer ? `/d/${dealer.slug}` : "";
  const publicUrl = dealer ? `${window.location.origin}${publicPath}` : "";

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  if (loading) {
    return (
      <div className="page">
        <p className="muted">{t("Loading your showroom…", "بجيب معرضك…")}</p>
      </div>
    );
  }

  if (!dealer) {
    return (
      <div className="page">
        <p className="dealer-error">{error || t("Please sign in again.", "ادخل تاني من فضلك.")}</p>
        <Link className="btn btn-primary" to="/dealer/login">
          {t("Sign in", "دخول")}
        </Link>
      </div>
    );
  }

  return (
    <div className="page dealer-dash">
      <header className="dealer-head">
        <div>
          <p className="eyebrow">{t("Showroom dashboard", "لوحة المعرض")}</p>
          <h1 className="display-sm">{dealer.name}</h1>
          <p className="muted small">
            {dealer.city} · {cars.length} {t("cars", "عربية")} · {dealer.email}
          </p>
        </div>
        <div className="dealer-head-actions">
          <a className="btn btn-ghost" href="#enquiries">
            {t("Enquiries", "الاستفسارات")}
            {newLeads ? <span className="dealer-count">{newLeads}</span> : null}
          </a>
          <Link className="btn btn-ghost" to={publicPath} target="_blank" rel="noreferrer">
            {t("View public page", "شوف الصفحة العامة")}
          </Link>
          <button className="btn btn-ghost" type="button" onClick={logout}>
            {t("Sign out", "خروج")}
          </button>
        </div>
      </header>

      <section className={`dealer-link${isNew ? " dealer-link-new" : ""}`} aria-label={t("Your public page", "صفحتك العامة")}>
        {isNew ? (
          <p className="eyebrow">{t("Your showroom page is live", "صفحة معرضك بقت شغالة")}</p>
        ) : null}
        <p className="dealer-link-label">
          {isNew
            ? t("Share this link with your buyers:", "ابعت اللينك ده للمشتري:")
            : t("Your public link:", "لينك معرضك:")}
        </p>
        <div className="dealer-link-row">
          <a className="dealer-link-url mono" href={publicPath} target="_blank" rel="noreferrer">
            {publicUrl}
          </a>
          <button className="btn btn-ghost" type="button" onClick={copyLink}>
            {copied ? t("Copied", "اتنسخ") : t("Copy", "انسخ")}
          </button>
        </div>
        {isNew ? (
          <p className="muted small">
            {t(
              "Next: add your first car. It shows on this page straight away.",
              "الخطوة اللي بعدها: ضيف أول عربية. هتبان على الصفحة على طول.",
            )}
          </p>
        ) : null}
      </section>

      <section className="dealer-brand" aria-label={t("Your brand", "هوية معرضك")}>
        <header className="dealer-leads-head">
          <h2>{t("Your brand", "هوية معرضك")}</h2>
          <span className="muted small">
            {t(
              "Your logo, colour, address and hours. This is what a buyer sees on your page.",
              "شعارك ولونك وعنوانك ومواعيدك. دي اللي المشتري بيشوفها على صفحتك.",
            )}
          </span>
        </header>
        <form className="dealer-form" onSubmit={saveBrand}>
          <div className="dealer-form-row">
            <label className="field">
              <span>{t("Showroom name", "اسم المعرض")}</span>
              <input value={brand.name} maxLength={80} required minLength={2} onChange={(e) => setBrand({ ...brand, name: e.target.value })} />
            </label>
            <label className="field">
              <span>{t("City", "المدينة")}</span>
              <input value={brand.city} maxLength={80} onChange={(e) => setBrand({ ...brand, city: e.target.value })} />
            </label>
          </div>
          <label className="field">
            <span>{t("Your link", "لينك معرضك")}</span>
            <div className="dealer-slug-row">
              <span className="muted mono">/d/</span>
              <input
                value={brand.slug}
                maxLength={60}
                dir="ltr"
                onChange={(e) => setBrand({ ...brand, slug: e.target.value })}
              />
            </div>
            <span className="muted small">
              {t(
                "Latin letters, numbers and dashes. Changing it changes the link you sent your buyers.",
                "حروف إنجليزي وأرقام وشرطات. لو غيرته، اللينك اللي بعته للمشتري بيتغير.",
              )}
            </span>
          </label>
          <div className="dealer-form-row">
            <div className="field">
              <span>{t("Logo", "الشعار")}</span>
              <div className="dealer-logo-row">
                {dealer.logo_url ? (
                  <img className="dealer-logo-thumb" src={dealer.logo_url} alt={t("Your logo", "شعارك")} />
                ) : null}
                <label className="dealer-logo-add">
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void pickLogo(e.target.files?.[0])}
                    disabled={brandBusy}
                  />
                  <span>
                    {brandBusy
                      ? t("Uploading…", "برفع…")
                      : dealer.logo_url
                        ? t("Change the logo", "غيّر الشعار")
                        : t("Upload a logo", "ارفع شعار")}
                  </span>
                </label>
                {dealer.logo_url ? (
                  <button className="btn btn-ghost small" type="button" onClick={dropLogo} disabled={brandBusy}>
                    {t("Remove", "شيل")}
                  </button>
                ) : null}
              </div>
            </div>
            <label className="field">
              <span>{t("Brand colour", "لون المعرض")}</span>
              <input
                type="color"
                value={brand.brand_color || "#d4f03a"}
                onChange={(e) => setBrand({ ...brand, brand_color: e.target.value })}
              />
            </label>
          </div>
          <div className="dealer-form-row">
            <label className="field">
              <span>{t("Address", "العنوان")}</span>
              <input
                value={brand.address}
                maxLength={200}
                onChange={(e) => setBrand({ ...brand, address: e.target.value })}
              />
            </label>
            <label className="field">
              <span>{t("Opening hours", "المواعيد")}</span>
              <input
                value={brand.hours}
                maxLength={200}
                onChange={(e) => setBrand({ ...brand, hours: e.target.value })}
              />
            </label>
          </div>
          <div className="dealer-form-row">
            <label className="field">
              <span>{t("WhatsApp number", "رقم الواتساب")}</span>
              <input
                dir="ltr"
                value={brand.whatsapp}
                maxLength={20}
                placeholder="+201000000000"
                onChange={(e) => setBrand({ ...brand, whatsapp: e.target.value })}
              />
            </label>
            <label className="field">
              <span>{t("Showroom language", "لغة المعرض الافتراضية")}</span>
              <select
                value={brand.default_lang || "en"}
                onChange={(e) => setBrand({ ...brand, default_lang: e.target.value })}
              >
                <option value="ar">{t("Arabic", "عربي")}</option>
                <option value="en">{t("English", "إنجليزي")}</option>
              </select>
            </label>
            <label className="field">
              <span>{t("Map link (optional)", "لينك خريطة (اختياري)")}</span>
              <input
                dir="ltr"
                value={brand.map_url}
                maxLength={400}
                placeholder="https://maps.google.com/..."
                onChange={(e) => setBrand({ ...brand, map_url: e.target.value })}
              />
            </label>
          </div>
          <label className="field">
            <span>{t("About the showroom", "عن المعرض")}</span>
            <textarea
              rows={3}
              maxLength={600}
              value={brand.about}
              onChange={(e) => setBrand({ ...brand, about: e.target.value })}
            />
          </label>
          <div className="dealer-form-actions">
            <button className="btn btn-primary" type="submit" disabled={brandBusy}>
              {brandBusy ? t("Saving…", "بيتحفظ…") : t("Save the brand", "احفظ الهوية")}
            </button>
            {brandMsg ? <span className="muted small">{brandMsg}</span> : null}
          </div>
        </form>
      </section>

      {error ? (
        <p className="dealer-error" role="alert">
          {error}
        </p>
      ) : null}

      <section className="dealer-leads" id="enquiries">
        <header className="dealer-leads-head">
          <h2>
            {t("Enquiries", "الاستفسارات")}
            {newLeads ? <span className="dealer-count">{newLeads}</span> : null}
          </h2>
          <span className="muted small">
            {t("Buyers who tapped “I'm interested”", "مشترين دوسوا «أنا مهتم»")}
          </span>
        </header>
        {leads.length === 0 ? (
          <p className="muted small dealer-leads-empty">
            {t(
              "No enquiries yet. When a buyer taps “I'm interested”, their number lands here.",
              "لسه مفيش استفسارات. أول ما حد يدوس «أنا مهتم» هيظهر هنا برقمه.",
            )}
          </p>
        ) : (
          <ul className="dealer-lead-list">
            {leads.map((l) => {
              const carTitle = [l.year, l.make, l.model].filter(Boolean).join(" ");
              const wa = waLink(
                l.phone,
                t(
                  `Hello ${l.customer_name || ""}, this is ${dealer.name} about the ${carTitle} you asked about on Veyera.`,
                  `أهلاً ${l.customer_name || ""}، أنا من ${dealer.name} بخصوص ${carTitle} اللي سألت عنها على فييرا.`,
                ),
              );
              return (
                <li key={l.id} className={`dealer-lead${l.status === "new" ? " is-new" : ""}`}>
                  <div className="dealer-lead-main">
                    <p className="dealer-lead-name">
                      {l.customer_name || l.phone}
                      {l.status === "new" ? <span className="dealer-lead-new">{t("New", "جديد")}</span> : null}
                    </p>
                    <p className="muted small">
                      {l.phone}
                      {carTitle ? ` · ${carTitle}` : ""}
                    </p>
                    {l.message ? <p className="dealer-lead-msg">{l.message}</p> : null}
                    <p className="muted small">{new Date(l.created_at).toLocaleString(lang === "ar" ? "ar-EG" : "en-US")}</p>
                  </div>
                  <div className="dealer-lead-actions">
                    {wa ? (
                      <a className="btn btn-primary" href={wa} target="_blank" rel="noreferrer">
                        {t("Reply on WhatsApp", "رد على واتساب")}
                      </a>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="dealer-toolbar">
        <button className="btn btn-primary" type="button" onClick={startNew}>
          {t("Add a car", "ضيف عربية")}
        </button>
        <button className="btn btn-ghost" type="button" onClick={() => setImportOpen((v) => !v)}>
          {importOpen ? t("Hide list import", "اقفل رفع اللستة") : t("Paste a list", "الصق لستة")}
        </button>
        <span className="muted small">
          {t("Five photos per car.", "٥ صور لكل عربية.")}
        </span>
      </div>

      {importOpen ? (
        <section className="panel dealer-import">
          <div className="panel-head">
            <h2>{t("Paste a list", "الصق لستة")}</h2>
            <span className="muted small">{t("One car per line", "عربية في كل سطر")}</span>
          </div>
          <p className="muted small">
            {t(
              "Copy the rows from Excel or Google Sheets and paste them here. Columns: year, make, model, price, mileage, fuel, gearbox, body, color. A header row is fine.",
              "انسخ السطور من إكسل أو جوجل شيت والصقها هنا. الأعمدة: السنة، الماركة، الموديل، السعر، الكيلومترات، الوقود، الفتيس، الشكل، اللون. سطر العناوين مقبول.",
            )}
          </p>
          <textarea
            className="dealer-import-box"
            rows={6}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={"2021, Toyota, Corolla, 18900, 62000, Petrol, Automatic, Sedan, White"}
            aria-label={t("Cars to add, one per line", "العربيات اللي هتتضاف، واحدة في كل سطر")}
          />
          <div className="dealer-import-actions">
            <button className="btn btn-primary" type="button" disabled={importing} onClick={runImport}>
              {importing ? t("Adding…", "بيتضاف…") : t("Add these cars", "ضيف العربيات دي")}
            </button>
            {preview ? (
              <span className="muted small">
                {t(
                  `${preview.rows.length} ready, ${preview.problems.length} with problems`,
                  `${preview.rows.length} جاهزة، ${preview.problems.length} فيها مشكلة`,
                )}
              </span>
            ) : null}
          </div>
          {importMsg ? (
            <p className="muted small" role="status">
              {importMsg}
            </p>
          ) : null}
          {importProblems.length ? (
            <ul className="dealer-import-problems">
              {importProblems.map((pr) => (
                <li key={`${pr.line}-${pr.reason}`}>
                  {t(`Line ${pr.line}: ${pr.reason}`, `سطر ${pr.line}: ${pr.reason}`)}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {showForm ? (
        <form className="panel dealer-form" onSubmit={save}>
          <div className="panel-head">
            <h2>{editing ? t("Edit car", "تعديل العربية") : t("New car", "عربية جديدة")}</h2>
            {editing ? (
              <span className="muted small mono">{editing}</span>
            ) : (
              <span className="muted small">{t("Photos can be added after saving", "الصور تتضاف بعد الحفظ")}</span>
            )}
          </div>

          <div className="dealer-form-row">
            <label className="field">
              <span>{t("Make", "الماركة")}</span>
              <input value={draft.make} onChange={(e) => setDraft({ ...draft, make: e.target.value })} required />
            </label>
            <label className="field">
              <span>{t("Model", "الموديل")}</span>
              <input value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} required />
            </label>
            <label className="field">
              <span>{t("Year", "السنة")}</span>
              <input
                type="number"
                min={1950}
                max={2100}
                value={draft.year}
                onChange={(e) => setDraft({ ...draft, year: Number(e.target.value) })}
                required
              />
            </label>
          </div>

          <div className="dealer-form-row">
            <label className="field">
              <span>{t(`Price (${dealer.currency})`, `السعر (${dealer.currency})`)}</span>
              <input
                type="number"
                min={0}
                step={1000}
                value={draft.price}
                onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })}
                required
              />
            </label>
            <label className="field">
              <span>{t("Mileage (km)", "الكيلومترات")}</span>
              <input
                type="number"
                min={0}
                step={500}
                value={draft.mileage}
                onChange={(e) => setDraft({ ...draft, mileage: Number(e.target.value) })}
                required
              />
            </label>
            <label className="field">
              <span>{t("Availability", "التوفر")}</span>
              <select
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value as CarStatus })}
              >
                <option value="available">{t("Available", "متاحة")}</option>
                <option value="reserved">{t("Reserved", "محجوزة")}</option>
                <option value="sold">{t("Sold", "متباعة")}</option>
              </select>
            </label>
          </div>

          <div className="dealer-form-row">
            <label className="field">
              <span>{t("Fuel", "الوقود")}</span>
              <select value={draft.fuel} onChange={(e) => setDraft({ ...draft, fuel: e.target.value })}>
                <option value="">{t("Not set", "مش محدد")}</option>
                {FUELS.map((f) => (
                  <option key={f} value={f}>
                    {fuelName(f, lang)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t("Gearbox", "الفتيس")}</span>
              <select value={draft.gearbox} onChange={(e) => setDraft({ ...draft, gearbox: e.target.value })}>
                <option value="">{t("Not set", "مش محدد")}</option>
                {GEARBOXES.map((g) => (
                  <option key={g} value={g}>
                    {gearboxName(g, lang)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t("Body", "الشكل")}</span>
              <select value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })}>
                <option value="">{t("Not set", "مش محدد")}</option>
                {BODIES.map((b) => (
                  <option key={b} value={b}>
                    {bodyName(b, lang)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t("Condition", "الحالة")}</span>
              <select
                value={draft.car_condition}
                onChange={(e) => setDraft({ ...draft, car_condition: e.target.value })}
              >
                <option value="">{t("Not set", "مش محدد")}</option>
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {carConditionLabel(c, lang)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t("Colour", "اللون")}</span>
              <input value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })} />
            </label>
          </div>

          <label className="field">
            <span>{t("Description", "الوصف")}</span>
            <textarea
              rows={4}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              placeholder={t("Service history, options, anything a buyer asks.", "تاريخ الصيانة، الكماليات، أي حاجة المشتري بيسأل عنها.")}
            />
          </label>

          {editing ? (
            <div className="dealer-photos">
              <div className="dealer-photos-head">
                <strong>{t("Photos", "الصور")}</strong>
                <span className="muted small">
                  {current?.images.length || 0}/5 ·{" "}
                  {t("first photo is the WhatsApp preview", "أول صورة هي معاينة واتساب")}
                </span>
              </div>
              <div className="dealer-photo-grid">
                {(current?.images || []).map((img, i) => (
                  <figure key={img.id} className={i === 0 ? "first" : ""}>
                    <img src={img.url} alt="" loading="lazy" />
                    <button type="button" onClick={() => removeImage(img.id)} aria-label={t("Remove", "شيل")}>
                      ×
                    </button>
                  </figure>
                ))}
                {(current?.images.length || 0) < 5 ? (
                  <label className="dealer-photo-add">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={(e) => upload(e.target.files)}
                      disabled={uploading}
                    />
                    <span>{uploading ? t("Uploading…", "برفع…") : t("+ Add photos", "+ ضيف صور")}</span>
                  </label>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="dealer-form-actions">
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? t("Saving…", "بحفظ…") : t("Save car", "احفظ العربية")}
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditing(null);
              }}
            >
              {t("Close", "إغلاق")}
            </button>
          </div>
        </form>
      ) : null}

      <section className="dealer-list">
        <div className="panel-head">
          <h2>{t("Your cars", "عربياتك")}</h2>
          <span className="muted small">{lang === "ar" ? `${cars.length} عربية` : `${cars.length} cars`}</span>
        </div>

        {cars.length === 0 ? (
          <div className="empty slim">
            <h3>{t("No cars yet", "مفيش عربيات لسه")}</h3>
            <p className="muted">
              {t("Add the first car and it appears on your public page straight away.", "ضيف أول عربية وهتظهر على صفحتك العامة على طول.")}
            </p>
            <button className="btn btn-primary" type="button" onClick={startNew}>
              {t("Add a car", "ضيف عربية")}
            </button>
          </div>
        ) : (
          <div className="dealer-cars">
            {cars.map((car) => (
              <article key={car.id} className="dealer-car">
                <div className="dealer-car-art">
                  {car.images[0] ? (
                    <img src={car.images[0].url} alt={`${car.year} ${car.make} ${car.model}`} loading="lazy" />
                  ) : (
                    <div className="dealer-car-noimg">{t("No photo", "من غير صورة")}</div>
                  )}
                  <span className={`badge ${car.status === "sold" ? "used" : "new"}`}>
                    {statusLabel(car.status, lang)}
                  </span>
                </div>
                <div className="dealer-car-body">
                  <h3>
                    {car.year} {car.make} {car.model}
                  </h3>
                  <p className="muted small">
                    <bdi>{fmtPrice(car.price, dealer.currency)}</bdi> · <bdi>{fmtKm(car.mileage)}</bdi>
                  </p>
                  <div className="dealer-car-actions">
                    <button className="btn btn-ghost" type="button" onClick={() => startEdit(car)}>
                      {t("Edit", "تعديل")}
                    </button>
                    <Link className="btn btn-ghost" to={`/car/${car.id}`} target="_blank" rel="noreferrer">
                      {t("Open page", "افتح الصفحة")}
                    </Link>
                    <button className="btn btn-ghost danger" type="button" onClick={() => remove(car)}>
                      {t("Delete", "احذف")}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
