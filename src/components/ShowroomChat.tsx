import { useEffect, useMemo, useRef, useState } from "react";
import { dealerApi, fmtKm, fmtPrice, waLink } from "../lib/dealerApi";
import { useI18n } from "../lib/i18n";

type Car = { id: string; title: string; price: number; mileage: number; fuel: string; gearbox: string };
type Turn = { role: "user" | "assistant"; content: string; car?: Car | null };

/**
 * The showroom's own sales assistant. It talks to one showroom's stock through
 * the API, hands the dealer a real lead, and gives the visitor a one-tap
 * WhatsApp message with the car and price already written out.
 */
export default function ShowroomChat({
  slug,
  dealerName,
  whatsapp,
  currency,
}: {
  slug: string;
  dealerName: string;
  whatsapp: string;
  currency: string;
}) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement | null>(null);

  const car = useMemo(() => [...turns].reverse().find((x) => x.car)?.car ?? null, [turns]);
  const said = useMemo(() => turns.filter((x) => x.role === "user").map((x) => x.content), [turns]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [turns, busy, open]);

  const send = async (message: string) => {
    const clean = message.trim();
    if (!clean || busy) return;
    const next: Turn[] = [...turns, { role: "user", content: clean }];
    setTurns(next);
    setText("");
    setBusy(true);
    setError("");
    try {
      const res = await dealerApi.chat(slug, next.map((x) => ({ role: x.role, content: x.content })));
      setTurns([...next, { role: "assistant", content: res.reply, car: res.car }]);
    } catch {
      setError(t("The line dropped. Try again, or call the showroom.", "الخط قطع. جرب تاني أو كلم المعرض."));
    } finally {
      setBusy(false);
    }
  };

  const saveLead = async () => {
    if (!car || phone.replace(/\D/g, "").length < 7) {
      setError(t("A phone number, so the showroom can call you.", "رقم تليفون عشان المعرض يكلمك."));
      return;
    }
    try {
      await dealerApi.sendLead({ car_id: car.id, name: name.trim() || phone, phone, message: said.slice(-3).join(" · ").slice(0, 400) });
      setSent(true);
      setError("");
    } catch {
      setError(t("Could not send that. Try the WhatsApp button.", "مقدرتش أبعت. جرب زرار واتساب."));
    }
  };

  const summary = [
    car ? `${car.title} — ${fmtPrice(car.price, currency)}` : "",
    name ? `${t("Name", "الاسم")}: ${name}` : "",
    phone ? `${t("Phone", "التليفون")}: ${phone}` : "",
    said.length ? `${t("Asked about", "سأل عن")}: ${said.slice(-2).join(" · ").slice(0, 200)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const wa = waLink(whatsapp, summary);

  if (!open) {
    return (
      <button className="sc-fab" type="button" onClick={() => setOpen(true)}>
        <span className="sc-fab-dot" aria-hidden="true" />
        {t("Ask about a car", "اسأل عن عربية")}
      </button>
    );
  }

  return (
    <div className="sc-panel" role="dialog" aria-label={t("Ask the showroom", "اسأل المعرض")}>
      <header className="sc-head">
        <div>
          <p className="sc-title">{dealerName}</p>
          <p className="sc-sub">{t("We answer about our own stock", "بنجاوب على مخزون المعرض بس")}</p>
        </div>
        <button className="sc-close" type="button" onClick={() => setOpen(false)} aria-label={t("Close", "اقفل")}>
          ×
        </button>
      </header>

      <div className="sc-list" ref={listRef}>
        {turns.length === 0 ? (
          <div className="sc-msg is-bot">
            {t(
              "Tell me what you need and I'll point you to one car. Budget, automatic or manual, what you'll use it for.",
              "قوللي محتاج إيه وأنا أوصلك لعربية واحدة. الميزانية، أوتوماتيك ولا مانيوال، وهتستخدمها في إيه.",
            )}
          </div>
        ) : null}
        {turns.map((m, i) => (
          <div key={i} className={`sc-msg ${m.role === "user" ? "is-me" : "is-bot"}`}>
            {m.content}
            {m.car ? (
              <div className="sc-car">
                <p className="sc-car-title">{m.car.title}</p>
                <p className="sc-car-price">
                  <bdi>{fmtPrice(m.car.price, currency)}</bdi>
                  {m.car.mileage ? <span className="muted"> · {fmtKm(m.car.mileage)}</span> : null}
                </p>
                <div className="sc-car-actions">
                  <a className="btn btn-primary small" href={`/d/${slug}/car/${m.car.id}`}>
                    {t("See the car", "شوف العربية")}
                  </a>
                </div>
              </div>
            ) : null}
          </div>
        ))}
        {busy ? <div className="sc-msg is-bot sc-typing">…</div> : null}
        {error ? <p className="sc-error">{error}</p> : null}
      </div>

      {turns.length === 0 ? (
        <div className="sc-chips">
          {[
            t("Automatic around 600k", "أوتوماتيك في حدود ٦٠٠ ألف"),
            t("The cheapest one", "أرخص عربية"),
            t("Family use, low mileage", "استعمال عائلي ومسافات قليلة"),
          ].map((c) => (
            <button key={c} type="button" className="sc-chip" onClick={() => void send(c)}>
              {c}
            </button>
          ))}
        </div>
      ) : null}

      {car ? (
        <div className="sc-lead">
          {sent ? (
            <>
              <p className="sc-lead-done">{t("Sent. The showroom has your number.", "وصل. المعرض عنده رقمك.")}</p>
              {wa ? (
                <a className="btn btn-primary small sc-wa" href={wa} target="_blank" rel="noreferrer">
                  {t("Send it to the showroom on WhatsApp", "ابعت للمعرض على واتساب")}
                </a>
              ) : null}
            </>
          ) : (
            <>
              <p className="sc-lead-label">{t("Your number, and the showroom calls you", "رقمك، والمعرض يكلمك")}</p>
              <div className="sc-lead-row">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("Name", "الاسم")} maxLength={60} />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t("Phone", "التليفون")}
                  inputMode="tel"
                  maxLength={20}
                />
              </div>
              <button className="btn btn-primary small" type="button" onClick={() => void saveLead()}>
                {t("Send my number", "ابعت رقمي")}
              </button>
            </>
          )}
        </div>
      ) : null}

      <form
        className="sc-input"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("Write here…", "اكتب هنا…")}
          maxLength={400}
          aria-label={t("Your message", "رسالتك")}
        />
        <button className="btn btn-primary small" type="submit" disabled={busy || !text.trim()}>
          {lang === "ar" ? "ابعت" : "Send"}
        </button>
      </form>
      <a className="sc-call" href={wa || "#"}>
        {t("Or call the showroom now", "أو كلم المعرض دلوقتي")}
      </a>
    </div>
  );
}
