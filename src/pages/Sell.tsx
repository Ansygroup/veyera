import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { money } from "../lib/format";
import { useStore } from "../store";
import { useI18n } from "../lib/i18n";

const CONDITIONS = [
  { id: "excellent", label: "Excellent", ar: "ممتازة", adj: 1400 },
  { id: "good", label: "Good", ar: "جيدة", adj: 0 },
  { id: "fair", label: "Fair", ar: "مقبولة", adj: -1900 },
];

const MAX_PHOTOS = 6;
const MAX_BYTES = 8 * 1024 * 1024;

interface Photo {
  id: string;
  url: string;
  name: string;
}

export default function Sell() {
  const { notify } = useStore();
  const { t, lang } = useI18n();
  const [make, setMake] = useState("Vantis");
  const [model, setModel] = useState("RS Sport");
  const [year, setYear] = useState(2021);
  const [km, setKm] = useState(62000);
  const [condition, setCondition] = useState("good");
  const [accident, setAccident] = useState(false);
  const [reference, setReference] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef<Photo[]>([]);
  photosRef.current = photos;

  useEffect(
    () => () => {
      photosRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    },
    [],
  );

  const base = Math.max(4200, 27000 - (2026 - year) * 2150);
  const mileageAdj = -(km / 10000) * 240;
  const adj = CONDITIONS.find((c) => c.id === condition)?.adj ?? 0;
  const mid = Math.max(
    1800,
    Math.round((base + mileageAdj + adj + (accident ? -2600 : 0)) / 50) * 50,
  );
  const low = Math.round((mid * 0.92) / 50) * 50;
  const high = Math.round((mid * 1.08) / 50) * 50;

  const addFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const accepted: Photo[] = [];
    let rejectedType = 0;
    let rejectedSize = 0;

    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) {
        rejectedType += 1;
        continue;
      }
      if (file.size > MAX_BYTES) {
        rejectedSize += 1;
        continue;
      }
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        url: URL.createObjectURL(file),
        name: file.name,
      });
    }

    const room = MAX_PHOTOS - photos.length;
    if (room <= 0) {
      notify(t("Six photos is the maximum", "الحد الأقصى ست صور"));
      return;
    }
    setPhotos((cur) => [...cur, ...accepted].slice(0, MAX_PHOTOS));

    if (accepted.length > room) {
      notify(t(`Only ${room} more photos fit`, `تتسع ${room} صور إضافية فقط`));
    }
    if (rejectedType) notify(t("Only image files are accepted", "نقبل ملفات الصور فقط"));
    if (rejectedSize) notify(t("Each photo must be under 8 MB", "كل صورة يجب أن تكون أقل من 8 ميجابايت"));
  };

  const removePhoto = (id: string) => {
    setPhotos((cur) => {
      const found = cur.find((p) => p.id === id);
      if (found) URL.revokeObjectURL(found.url);
      return cur.filter((p) => p.id !== id);
    });
  };

  const request = () => {
    const ref = `TR-${Math.floor(100000 + Math.random() * 899999)}`;
    setReference(ref);
    notify(
      t(
        `Appraisal requested — ${ref}`,
        `تم طلب التقييم — ${ref}`,
      ),
    );
  };

  const conditionLabel = (id: string) => {
    const found = CONDITIONS.find((c) => c.id === id);
    if (!found) return id;
    return lang === "ar" ? found.ar : found.label;
  };

  return (
    <div className="page sell">
      <header className="page-head">
        <p className="eyebrow">{t("Sell or trade in · Denver hub", "البيع أو الاستبدال · مركز دنفر")}</p>
        <h1 className="display-sm">
          {t("Your car, priced in 20 minutes.", "سيارتك، بسعر خلال 20 دقيقة.")}
        </h1>
        <p className="section-sub">
          {t(
            "We buy outright or take it against anything in the inventory. No listing fees, no tyre-kickers, and the offer stands for seven days.",
            "نشتري نقدًا أو نقبلها مقابل أي سيارة في المعرض. بلا رسوم إعلان، وبلا متطفلين، والعرض صالح سبعة أيام.",
          )}
        </p>
      </header>

      <div className="sell-layout">
        <section className="panel">
          <div className="panel-head">
            <h2>{t("Tell us about the car", "أخبرنا عن السيارة")}</h2>
            <span className="muted small">
              {t("Estimate updates as you type", "التقدير يتحدث أثناء الكتابة")}
            </span>
          </div>

          <div className="sell-grid">
            <label className="field">
              <span>{t("Make", "الصانع")}</span>
              <input value={make} onChange={(e) => setMake(e.target.value)} />
            </label>
            <label className="field">
              <span>{t("Model", "الطراز")}</span>
              <input value={model} onChange={(e) => setModel(e.target.value)} />
            </label>
            <label className="field">
              <span>{t("Year", "السنة")}</span>
              <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {Array.from({ length: 18 }, (_, i) => 2026 - i).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t("Mileage (km)", "المسافة (كم)")}</span>
              <input
                type="number"
                min={0}
                step={500}
                value={km}
                onChange={(e) => setKm(Number(e.target.value))}
              />
            </label>
            <label className="field">
              <span>{t("Condition", "الحالة")}</span>
              <select value={condition} onChange={(e) => setCondition(e.target.value)}>
                {CONDITIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === "ar" ? c.ar : c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field switch-field">
              <span>{t("Accident history", "سجل الحوادث")}</span>
              <button
                type="button"
                className={`switch ${accident ? "on" : ""}`}
                aria-pressed={accident}
                aria-label={t("Accident history", "سجل الحوادث")}
                onClick={() => setAccident((v) => !v)}
              >
                <i />
              </button>
            </label>
          </div>

          <div className="photo-field">
            <div className="photo-label">
              <strong>{t("Photos", "الصور")}</strong>
              <span className="photo-count">
                {t(
                  `${photos.length} of ${MAX_PHOTOS} added`,
                  `${photos.length} من ${MAX_PHOTOS} مضافة`,
                )}
              </span>
            </div>
            <label
              className={`photo-drop ${dragging ? "drag" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                addFiles(e.dataTransfer.files);
              }}
            >
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <span className="photo-drop-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
                  <path
                    d="M4 8.5h3l1.5-2h7L17 8.5h3v10H4v-10Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="13" r="3.2" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </span>
              <span className="photo-drop-text">
                <strong>
                  {t("Add photos of your car", "أضف صورًا لسيارتك")}
                </strong>
                <span>
                  {t(
                    "Front, rear, both sides, interior, odometer · JPG or PNG, up to 8 MB each",
                    "الأمام والخلف والجانبان والداخلية والعداد · JPG أو PNG، حتى 8 ميجابايت لكل صورة",
                  )}
                </span>
              </span>
            </label>

            {photos.length > 0 && (
              <div className="photo-grid">
                {photos.map((p) => (
                  <div className="photo-thumb" key={p.id}>
                    <img src={p.url} alt={p.name} />
                    <button
                      type="button"
                      onClick={() => removePhoto(p.id)}
                      aria-label={t(`Remove ${p.name}`, `إزالة ${p.name}`)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
            <p className="photo-note">
              {t(
                "Photos stay in this browser for the demo. In production they upload straight to the appraisal team.",
                "الصور تبقى في هذا المتصفح للتجربة. في النسخة الحقيقية تُرفع مباشرة إلى فريق التقييم.",
              )}
            </p>
          </div>

          <p className="muted small sell-note">
            {t(
              "The estimate uses year, mileage and condition only. A 20-minute inspection at the hub confirms the final number, and we honour it for seven days.",
              "التقدير يعتمد على السنة والمسافة والحالة فقط. فحص 20 دقيقة في المركز يؤكد الرقم النهائي، ونلتزم به سبعة أيام.",
            )}
          </p>
        </section>

        <aside className="sell-result">
          <p className="eyebrow">{t("Instant estimate", "تقدير فوري")}</p>
          <h2 className="sell-range">
            {money(low)} <span>–</span> {money(high)}
          </h2>
          <p className="muted small">
            {t(
              `For a ${year} ${make} ${model || "car"} with ${km.toLocaleString("en-US")} km in ${conditionLabel(condition).toLowerCase()} condition.`,
              `لسيارة ${make} ${model || ""} موديل ${year} بمسافة ${km.toLocaleString("en-US")} كم وحالة ${conditionLabel(condition)}.`,
            )}
          </p>

          <ul className="sell-points">
            <li>{t("Free appraisal — 20 minutes, no obligation", "تقييم مجاني — 20 دقيقة، بلا التزام")}</li>
            <li>{t("Payment the same day by bank transfer", "الدفع في نفس اليوم بتحويل بنكي")}</li>
            <li>{t("Buy from us within 30 days and we add $500", "اشترِ منا خلال 30 يومًا ونضيف 500 دولار")}</li>
            <li>{t("We settle any outstanding finance directly", "نسدد أي تمويل قائم مباشرة")}</li>
          </ul>

          {reference ? (
            <div className="sell-booked" role="status">
              <strong>{t("Appraisal requested", "تم طلب التقييم")}</strong>
              <span className="mono">{reference}</span>
              <p className="muted small">
                {t(
                  `We'll call within one working day to confirm a time at 1420 Blake St.${
                    photos.length ? ` ${photos.length} photos attached.` : ""
                  }`,
                  `سنتصل خلال يوم عمل واحد لتأكيد موعد في 1420 Blake St.${photos.length ? ` أُرفقت ${photos.length} صور.` : ""}`,
                )}
              </p>
            </div>
          ) : (
            <button className="btn btn-primary sell-cta" type="button" onClick={request}>
              {t("Book a 20-minute appraisal", "احجز تقييمًا في 20 دقيقة")}
            </button>
          )}

          <Link className="link-more" to="/buy">
            {t("Or browse what you could trade into", "أو تصفّح ما يمكنك الاستبدال به")} →
          </Link>
        </aside>
      </div>

      <section className="sell-how">
        {[
          {
            n: "01",
            t: t("Send the details", "أرسل التفاصيل"),
            d: t(
              "Two minutes here. Photos help but are not required yet.",
              "دقيقتان هنا. الصور تساعد لكنها ليست مطلوبة بعد.",
            ),
          },
          {
            n: "02",
            t: t("Drive it in", "قُدها إلى المركز"),
            d: t(
              "Twenty minutes on the ramp. We check paint, brakes and diagnostics.",
              "عشرون دقيقة على المنصة. نفحص الطلاء والفرامل والتشخيص.",
            ),
          },
          {
            n: "03",
            t: t("Take the money", "استلم المبلغ"),
            d: t(
              "Bank transfer the same day, or put it straight against a car.",
              "تحويل بنكي في نفس اليوم، أو اخصمه مباشرة من سيارة.",
            ),
          },
        ].map((s) => (
          <article key={s.n}>
            <span className="mono muted small">{s.n}</span>
            <h3>{s.t}</h3>
            <p className="muted small">{s.d}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
