import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { dealerApi, ApiError } from "../lib/dealerApi";
import { useI18n } from "../lib/i18n";

export default function DealerAuth({ mode }: { mode: "login" | "register" }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    dealerApi
      .me()
      .then(() => navigate("/dashboard", { replace: true }))
      .catch(() => {
        /* not signed in: stay here */
      });
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "register") {
        await dealerApi.register({ name, city, email, password, phone, whatsapp, code });
        navigate("/dashboard?new=1", { replace: true });
      } else {
        await dealerApi.login({ email, password });
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("Something went wrong", "حصل خطأ"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page dealer-auth">
      <p className="eyebrow">{t("Veyera for showrooms", "فييرا للمعارض")}</p>
      <h1 className="display-sm">
        {mode === "register"
          ? t("Open your showroom", "افتح معرضك")
          : t("Sign in to your showroom", "ادخل على معرضك")}
      </h1>
      <p className="section-sub">
        {mode === "register"
          ? t(
              "One page for your whole stock. Add a car once and share a link that previews well on WhatsApp.",
              "صفحة واحدة لكل مخزونك. ضيف العربية مرة واحدة وشارك لينك بيبان حلو على واتساب.",
            )
          : t(
              "Your stock, your photos, your page. Nothing of anyone else's.",
              "مخزونك وصورك وصفحتك. ولا حاجة تخص حد تاني.",
            )}
      </p>

      <form className="panel dealer-form" onSubmit={submit}>
        {mode === "register" ? (
          <>
            <div className="dealer-form-row">
              <label className="field">
                <span>{t("Showroom name", "اسم المعرض")}</span>
                <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
              </label>
              <label className="field">
                <span>{t("City", "المدينة")}</span>
                <input value={city} onChange={(e) => setCity(e.target.value)} required minLength={2} />
              </label>
            </div>
            <div className="dealer-form-row">
              <label className="field">
                <span>{t("Phone", "التليفون")}</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" />
              </label>
              <label className="field">
                <span>{t("WhatsApp number", "رقم واتساب")}</span>
                <input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  inputMode="tel"
                  placeholder={t("Same as phone if empty", "نفس التليفون لو فاضي")}
                />
              </label>
            </div>
            <label className="field">
              <span>{t("Invite code", "كود الدعوة")}</span>
              <input value={code} onChange={(e) => setCode(e.target.value)} required dir="ltr" />
            </label>
          </>
        ) : null}

        <label className="field">
          <span>{t("Email", "الإيميل")}</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />
        </label>
        <label className="field">
          <span>{t("Password", "الباسورد")}</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={mode === "register" ? 8 : 1}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
          />
          {mode === "register" ? (
            <em className="muted small">{t("At least 8 characters.", "٨ حروف على الأقل.")}</em>
          ) : null}
        </label>

        {error ? (
          <p className="dealer-error" role="alert">
            {error}
          </p>
        ) : null}

        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy
            ? t("One moment…", "لحظة…")
            : mode === "register"
              ? t("Create showroom", "إنشاء المعرض")
              : t("Sign in", "دخول")}
        </button>

        <p className="muted small dealer-switch">
          {mode === "register" ? (
            <>
              {t("Already have a showroom?", "عندك معرض بالفعل؟")}{" "}
              <Link to="/dealer/login">{t("Sign in", "ادخل")}</Link>
            </>
          ) : (
            <>
              {t("New here?", "أول مرة؟")}{" "}
              <Link to="/dealer/register">{t("Open a showroom", "افتح معرض")}</Link>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
