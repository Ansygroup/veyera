import { useState } from "react";
import { Link } from "react-router-dom";
import { CARS, carBySlug } from "../data/cars";
import CarArt from "../components/CarArt";
import { useStore } from "../store";
import { useI18n } from "../lib/i18n";

const SLOTS = ["09:00", "10:30", "12:00", "14:00", "15:30", "17:00"];

export default function Drives() {
  const { t, lang } = useI18n();
  const { drives, bookDrive, cancelDrive, notify } = useStore();
  const [slug, setSlug] = useState(CARS[0].slug);
  const [date, setDate] = useState(
    new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10),
  );
  const [slot, setSlot] = useState("10:30");

  const sorted = [...drives].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="page drives">
      <header className="page-head">
        <p className="eyebrow">{t("Test drives · Denver hub", "تجارب القيادة · مركز دنفر")}</p>
        <h1 className="display-sm">{t("Drives", "القيادة")}</h1>
        <p className="section-sub">
          {t(
            "45 minutes, no deposit, no salesperson in the passenger seat. Bring your licence; we bring the car charged and fuelled.",
            "45 دقيقة، بلا عربون، وبلا مندوب في مقعد الراكب. أحضِر رخصتك؛ نحضر السيارة مشحونة وممتلئة بالوقود.",
          )}
        </p>
      </header>

      <div className="fin-layout">
        <div className="fin-col">
          <section className="panel">
            <div className="panel-head">
              <h2>{t("Your bookings", "حجوزاتك")}</h2>
              <span className="muted small">
                {sorted.length
                  ? t(`${sorted.length} scheduled`, `${sorted.length} مجدولة`)
                  : t("Nothing booked", "لا شيء محجوز")}
              </span>
            </div>

            {sorted.length === 0 ? (
              <div className="empty slim">
                <h3>{t("No test drives booked", "لم تُحجز تجارب قيادة")}</h3>
                <p className="muted">
                  {t(
                    "Pick a car on the right, or open any listing and choose a time.",
                    "اختر سيارة على اليمين، أو افتح أي إعلان واختر وقتًا.",
                  )}
                </p>
                <Link className="btn btn-primary" to="/buy">
                  {t("Browse cars", "تصفّح السيارات")}
                </Link>
              </div>
            ) : (
              <div className="drive-list">
                {sorted.map((d) => {
                  const car = carBySlug(d.slug);
                  if (!car) return null;
                  return (
                    <article className="drive" key={d.id}>
                      <CarArt
                        id={`drive-${d.id}`}
                        slug={car.slug}
                        alt={`${car.year} ${car.brand} ${car.model}`}
                        body={car.body}
                        paint={car.paint}
                        ink={car.ink}
                        className="art drive-art"
                      />
                      <div className="drive-info">
                        <span className="mono muted small">{d.id.toUpperCase()}</span>
                        <h3>
                          {car.brand} {car.model}
                        </h3>
                        <p className="muted small">
                          {new Date(d.date).toLocaleDateString(
                            lang === "ar" ? "ar-SA" : "en-US",
                            {
                              weekday: "long",
                              month: "short",
                              day: "numeric",
                            },
                          )}{" "}
                          · {d.slot} · 45 {t("min", "دقيقة")}
                        </p>
                        <p className="muted small">
                          {car.dealer.name}, {car.dealer.city}
                        </p>
                      </div>
                      <div className="drive-actions">
                        <Link className="btn btn-ghost small" to={`/car/${car.slug}`}>
                          {t("View car", "عرض السيارة")}
                        </Link>
                        <button
                          type="button"
                          className="link-under small"
                          onClick={() => {
                            cancelDrive(d.id);
                            notify(t("Test drive cancelled", "أُلغيت تجربة القيادة"));
                          }}
                        >
                          {t("Cancel", "إلغاء")}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>{t("What to expect", "ماذا تتوقع")}</h2>
            </div>
            <ul className="checks">
              <li>{t("Bring a valid licence and a card for the refundable $0 hold.", "أحضِر رخصة سارية وبطاقة للحجز 0 $ القابل للاسترجاع.")}</li>
              <li>{t("Routes include city, highway and a hill — about 24 km.", "المسارات تتضمن مدينة وطريقًا سريعًا وتلًا — حوالي 24 كم.")}</li>
              <li>{t("You drive alone. An advisor meets you at the car and that is it.", "تقود بمفردك. مستشار يقابلك عند السيارة وهذا كل شيء.")}</li>
              <li>{t("Trade-in appraisal takes 15 minutes if you want one.", "تقييم الاستبدال يأخذ 15 دقيقة إذا أردت.")}</li>
            </ul>
          </section>
        </div>

        <aside className="fin-col side">
          <form
            className="panel booking-card"
            onSubmit={(e) => {
              e.preventDefault();
              bookDrive(slug, date, slot);
              notify(t("Test drive booked — check your bookings", "تم حجز تجربة القيادة — تحقق من حجوزاتك"));
            }}
          >
            <div className="panel-head">
              <h2>{t("Book another", "احجز أخرى")}</h2>
            </div>
            <label className="field">
              <span>{t("Car", "السيارة")}</span>
              <select value={slug} onChange={(e) => setSlug(e.target.value)}>
                {CARS.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.brand} {c.model}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>{t("Date", "التاريخ")}</span>
              <input
                type="date"
                value={date}
                min={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <div className="field">
              <span>{t("Time", "الوقت")}</span>
              <div className="seg wrap">
                {SLOTS.map((x) => (
                  <button
                    key={x}
                    type="button"
                    className={slot === x ? "on" : ""}
                    aria-pressed={slot === x}
                    onClick={() => setSlot(x)}
                  >
                    {x}
                  </button>
                ))}
              </div>
            </div>
            <button className="btn btn-primary full" type="submit">
              {t("Confirm test drive", "أكّد تجربة القيادة")}
            </button>
            <p className="price-note">
              {t("Free to book, free to cancel. We will text a reminder the day before.", "الحجز والإلغاء مجانيان. سنرسل تذكيرًا في اليوم السابق.")}
            </p>
          </form>
        </aside>
      </div>
    </div>
  );
}
