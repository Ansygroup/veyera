import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../store";
import { USE_BACKEND, apiChat } from "../lib/api";
import { answer, greeting } from "../lib/agent";
import { CARS, carBySlug } from "../data/cars";
import { DRAFT_KINDS, TONES, draft, type DraftKind, type Tone } from "../lib/writer";
import {
  createListener,
  speak,
  speechSupported,
  stopSpeaking,
  ttsSupported,
  type Listener,
} from "../lib/speech";
import { money } from "../lib/format";
import { useI18n } from "../lib/i18n";
import VoiceAgent from "./VoiceAgent";
import type { Car } from "../types";

interface Msg {
  id: number;
  role: "user" | "ai";
  text: string;
  cars?: Car[];
  chips?: string[];
  to?: string;
  toLabel?: string;
}

let nextId = 1;

const CHAT_KEY = "veyra.chat.v1";

const CHIP_AR: Record<string, string> = {
  "Book another drive": "احجز تجربة قيادة أخرى",
  "Delivery details": "تفاصيل التسليم",
  "Browse cars": "تصفح السيارات",
  "Finance this car": "تمويل هذه السيارة",
  "Cancel that booking": "إلغاء ذلك الحجز",
  "Show cheaper cars": "عرض سيارات أرخص",
  "Compare lender offers": "مقارنة عروض التمويل",
  "Book a test drive": "احجز تجربة قيادة",
  "Best value car": "أفضل قيمة",
  "Fastest car": "أسرع سيارة",
  "Cheapest car": "أرخص سيارة",
  "Finance the cheapest": "تمويل الأرخص",
  "Show new cars": "عرض سيارات جديدة",
  "Show it": "عرضها",
  "Under $30k": "أقل من 30 ألف",
  "Most powerful car": "أقوى سيارة",
  "Compare my shortlist": "مقارنة قائمتي",
  "Electric under $45k": " كهربائي أقل من 45 ألف",
  "Where is my order?": "أين طلبي؟",
  "How does the deposit work?": "كيف يعمل العربون؟",
  "Returns policy": "سياسة الإرجاع",
  "Under $40k": "أقل من 40 ألف",
  "Electric": "كهربائي",
  "Seven seats": "7 مقاعد",
  "Compare these": "قارن هذه",
  "Warranty": "الضمان",
  "Deposit": "العربون",
  "Show the cheapest": "عرض الأرخص",
};

const chipLabel = (chip: string, lang: string): string => {
  if (lang !== "ar") return chip;
  if (CHIP_AR[chip]) return CHIP_AR[chip];
  const m = chip.match(/^Finance the (.+)$/);
  if (m) return `تمويل ${m[1]}`;
  return chip;
};

interface StoredMsg extends Omit<Msg, "cars"> {
  cars?: string[];
}

const loadChat = (): Msg[] => {
  try {
    const raw = sessionStorage.getItem(CHAT_KEY);
    if (!raw) return [];
    const stored = JSON.parse(raw) as StoredMsg[];
    const messages = stored.map((m) => ({
      ...m,
      cars: (m.cars ?? [])
        .map((slug) => carBySlug(slug))
        .filter((c): c is Car => !!c),
    }));
    const ids = messages.map((m) => m.id);
    if (ids.length) nextId = Math.max(nextId, ...ids) + 1;
    return messages;
  } catch {
    return [];
  }
};

export default function Concierge() {
  const { saved, compare, prefs, orders, bookDrive, notify, toggleCompare } = useStore();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [launcherReady, setLauncherReady] = useState(false);
  const [mode, setMode] = useState<"chat" | "write">("chat");
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>(loadChat);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [voice, setVoice] = useState(
    () => typeof localStorage !== "undefined" && localStorage.getItem("veyra.voice") === "1",
  );
  const [slug, setSlug] = useState(() => compare[0] ?? CARS[0].slug);
  const [kind, setKind] = useState<DraftKind>("listing");
  const [tone, setTone] = useState<Tone>("warm");
  const [output, setOutput] = useState("");

  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const listenerRef = useRef<Listener | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const ctxRef = useRef({ saved, compare, name: prefs.name, orders, lang });
  ctxRef.current = { saved, compare, name: prefs.name, orders, lang };
  const voiceRef = useRef(voice);
  voiceRef.current = voice;

  const run = useCallback(
    (q: string) => {
      const result = answer(q, ctxRef.current);
      const aiId = nextId++;
      setMsgs((m) => [
        ...m,
        {
          id: aiId,
          role: "ai",
          text: result.text,
          cars: result.cars,
          chips: result.chips,
          to: result.to,
          toLabel: result.toLabel,
        },
      ]);
      if (result.booking) {
        bookDrive(result.booking.slug, result.booking.date, result.booking.slot);
        notify("Test drive added to your bookings");
      }
      if (voiceRef.current) speak(result.text);
      // Optional cloud LLM: enrich the reply when the backend has a key,
      // keeping the structured cards/actions from the local agent.
      if (USE_BACKEND) {
        void apiChat(q, ctxRef.current).then((reply) => {
          if (!reply) return;
          setMsgs((m) =>
            m.map((msg) => (msg.id === aiId ? { ...msg, text: reply } : msg)),
          );
          if (voiceRef.current) speak(reply);
        });
      }
    },
    [bookDrive, notify],
  );

  const send = useCallback(
    (raw: string) => {
      const q = raw.trim();
      if (!q || thinking) return;
      setMsgs((m) => [...m, { id: nextId++, role: "user", text: q }]);
      setInput("");
      setInterim("");
      setError(null);
      setThinking(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        setThinking(false);
        run(q);
      }, 460);
    },
    [run, thinking],
  );

  const stopListening = useCallback(() => {
    listenerRef.current?.stop();
    listenerRef.current = null;
    setListening(false);
    setInterim("");
  }, []);

  const startListening = useCallback(() => {
    if (!speechSupported()) {
      setError("Voice input needs Chrome or Edge. Typing always works.");
      return;
    }
    stopSpeaking();
    const listener = createListener({
      onInterim: (t) => setInterim(t),
      onFinal: (t) => {
        setListening(false);
        setInterim("");
        listenerRef.current = null;
        send(t);
      },
      onError: (code) => {
        setListening(false);
        listenerRef.current = null;
        setInterim("");
        setError(
          code === "not-allowed" || code === "service-not-allowed"
            ? "Microphone access is blocked. Allow it for this site and try again."
            : code === "no-speech"
              ? "I didn't catch that — press the mic and speak again."
              : "Voice input failed here. Typing works just as well.",
        );
      },
      onEnd: () => {
        setListening(false);
        listenerRef.current = null;
      },
    });
    if (!listener) {
      setError("Voice input is unavailable in this browser.");
      return;
    }
    listenerRef.current = listener;
    setError(null);
    setListening(true);
    listener.start();
  }, [send]);

  const toggleVoice = () => {
    const next = !voice;
    setVoice(next);
    localStorage.setItem("veyra.voice", next ? "1" : "0");
    if (!next) stopSpeaking();
    if (next && !ttsSupported()) setError("Speech output is not available in this browser.");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape" && !document.querySelector(".voice")) {
        setOpen(false);
        listenerRef.current?.abort();
        listenerRef.current = null;
        setListening(false);
      }
    };
    const onAsk = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("veyra:concierge", onAsk);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("veyra:concierge", onAsk);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement | null;
    setMsgs((m) =>
      m.length ? m : [{ id: nextId++, role: "ai", ...greeting(ctxRef.current) }],
    );
    const t = window.setTimeout(() => inputRef.current?.focus(), 160);
    return () => {
      window.clearTimeout(t);
      previousFocus.current?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      stopListening();
      stopSpeaking();
      setVoiceOpen(false);
    }
  }, [open, stopListening]);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, thinking, interim, error, mode]);

  useEffect(() => {
    try {
      const stored: StoredMsg[] = msgs.slice(-30).map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text,
        cars: m.cars?.map((c) => c.slug),
        chips: m.chips,
        to: m.to,
        toLabel: m.toLabel,
      }));
      sessionStorage.setItem(CHAT_KEY, JSON.stringify(stored));
    } catch {
      /* private mode or quota — the chat still works in memory */
    }
  }, [msgs]);

  const clearChat = () => {
    sessionStorage.removeItem(CHAT_KEY);
    stopSpeaking();
    setMsgs([{ id: nextId++, role: "ai", ...greeting(ctxRef.current) }]);
  };

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      listenerRef.current?.abort();
      stopSpeaking();
    },
    [],
  );

  const lastAi = [...msgs].reverse().find((m) => m.role === "ai");
  // The launcher stays out of the way until the visitor has scrolled past the first screen.
  useEffect(() => {
    const onScroll = () => setLauncherReady(window.scrollY > 480);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const car = carBySlug(slug) ?? CARS[0];

  const generate = () => {
    setOutput(
      draft({ car, kind, tone, compareSlugs: compare, name: prefs.name }),
    );
  };

  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(output);
      notify("Draft copied");
    } catch {
      notify("Select the text and copy it manually");
    }
  };

  return (
    <>
      {!open && launcherReady && (
        <button
          type="button"
          className="concierge-launcher"
          onClick={() => setOpen(true)}
          aria-label={t("Ask Veyera, the AI concierge", "اسأل فييرا، المساعد الذكي")}
        >
          <span className="cl-icon" aria-hidden="true">
            <SparkIcon />
          </span>
          <span className="cl-text">
            {t("Ask Veyera", "اسأل فييرا")}
            <em>{t("AI · voice · writing", "AI · صوت · كتابة")}</em>
          </span>
          <span className="cl-dot" aria-hidden="true" />
        </button>
      )}

      {open && (
        <section
          className="concierge"
          role="dialog"
          aria-modal="false"
          aria-label={t("Veyera AI concierge", "مساعد فييرا الذكي")}
        >
          <header className="vc-head">
            <span className="vc-avatar" aria-hidden="true">
              V
              <i />
            </span>
            <div className="vc-who">
              <strong>{mode === "chat" ? t("Veyera concierge", "مساعد فييرا") : t("Writing studio", "استوديو الكتابة")}</strong>
              <span className={listening ? "vc-state live" : "vc-state"}>
                {listening ? t("Listening…", "أسمع…") : thinking ? t("Thinking…", "أفكر…") : mode === "chat" ? t("AI · local", "AI · محلي") : t("Drafts from live data", "مسودات من بيانات حية")}
              </span>
            </div>
            <div className="vc-actions">
              <button
                type="button"
                className={`vc-icon ${voice ? "on" : ""}`}
                onClick={toggleVoice}
                aria-pressed={voice}
                aria-label={voice ? t("Turn spoken replies off", "إيقاف الردود المسموعة") : t("Turn spoken replies on", "تشغيل الردود المسموعة")}
                title={voice ? t("Spoken replies on", "الردود المسموعة مفعّلة") : t("Spoken replies off", "الردود المسموعة معطّلة")}
              >
                <SpeakerIcon muted={!voice} />
              </button>
              <button
                type="button"
                className="vc-icon"
                onClick={() => {
                  stopListening();
                  setVoiceOpen(true);
                }}
                aria-label={t("Open the voice agent", "فتح وكيل الصوت")}
                title={t("Talk to Veyera", "تحدث إلى فييرا")}
              >
                <WaveIcon />
              </button>
              <button
                type="button"
                className="vc-icon"
                onClick={() => setOpen(false)}
                aria-label={t("Close concierge", "إغلاق المساعد")}
                title={t("Close", "إغلاق")}
              >
                <CloseIcon />
              </button>
            </div>
          </header>

          <div className="vc-tabs" role="tablist" aria-label={t("Concierge mode", "وضع المساعد")}>
            <button
              type="button"
              role="tab"
              id="vc-tab-chat"
              aria-selected={mode === "chat"}
              aria-controls="vc-panel-chat"
              className={mode === "chat" ? "on" : ""}
              onClick={() => setMode("chat")}
            >{t("Chat", "محادثة")}
            </button>
            <button
              type="button"
              role="tab"
              id="vc-tab-write"
              aria-selected={mode === "write"}
              aria-controls="vc-panel-write"
              className={mode === "write" ? "on" : ""}
              onClick={() => setMode("write")}
            >{t("Write", "كتابة")}
            </button>
            <span className="vc-tabs-hint">
              {mode === "chat" ? t("Ask or talk", "اسأل أو تحدث") : t("Emails, listings, captions", "بريد، إعلانات، تعليقات")}
            </span>
            {mode === "chat" && msgs.length > 1 && (
              <button type="button" className="vc-clear" onClick={clearChat}>{t("Clear", "مسح")}
              </button>
            )}
          </div>

          {mode === "chat" ? (
            <div id="vc-panel-chat" role="tabpanel" aria-labelledby="vc-tab-chat">
              <div className="vc-log" ref={logRef} aria-live="polite" aria-relevant="additions">
                {msgs.map((m) =>
                  m.role === "user" ? (
                    <div className="vc-row vc-user" key={m.id}>
                      <p className="vc-bubble">{m.text}</p>
                    </div>
                  ) : (
                    <div className="vc-row vc-ai" key={m.id}>
                      <p className="vc-bubble">{m.text}</p>
                      {m.cars && m.cars.length > 0 && (
                        <div className="vc-cars">
                          {m.cars.map((c) => (
                            <Link
                              key={c.slug}
                              to={`/car/${c.slug}`}
                              className="vc-car"
                              onClick={() => setOpen(false)}
                            >
                              <img src={`/cars/${c.slug}.webp`} alt={`${c.brand} ${c.model}`} loading="lazy" decoding="async" />
                              <span>
                                <strong>
                                  {c.brand} {c.model}
                                </strong>
                                <em>
                                  {money(c.price)} · {c.year} · {c.fuel}
                                </em>
                              </span>
                              <ArrowIcon />
                            </Link>
                          ))}
                        </div>
                      )}
                      {m.to && m.toLabel && (
                        <Link className="vc-link" to={m.to} onClick={() => setOpen(false)}>
                          {m.toLabel}
                          <ArrowIcon />
                        </Link>
                      )}
                      {m.id === lastAi?.id && m.chips && m.chips.length > 0 && (
                        <div className="vc-chips">
                          {m.chips.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => {
                                if (chip === "Compare these" && m.cars?.length) {
                                  m.cars
                                    .slice(0, 3)
                                    .forEach((c) => {
                                      if (!compare.includes(c.slug)) toggleCompare(c.slug);
                                    });
                                  notify("Added to your compare tray");
                                  setOpen(false);
                                  navigate("/saved/compare");
                                  return;
                                }
                                send(chip);
                              }}
                            >
                              {chipLabel(chip, lang)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ),
                )}

                {thinking && (
                  <div className="vc-row vc-ai">
                    <p className="vc-bubble vc-typing" aria-label={t("Thinking", "أفكر")}>
                      <span />
                      <span />
                      <span />
                    </p>
                  </div>
                )}

                {listening && (
                  <div className="vc-row vc-ai">
                    <p className="vc-listening">
                      <span className="vc-wave" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                        <i />
                      </span>
                      {interim || t("Speak now — I'm listening.", "تحدث الآن — أسمع.")}
                    </p>
                  </div>
                )}

                {error && <p className="vc-error">{error}</p>}
              </div>

              <form
                className="vc-composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
              >
                <input
                  ref={inputRef}
                  value={listening && interim ? interim : input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={listening ? t("Listening…", "أسمع…") : t("Ask about a car, a payment, a booking…", "اسأل عن سيارة، قسط، أو حجز…")}
                  aria-label={t("Message the Veyera concierge", "رسالة إلى مساعد فييرا")}
                  autoComplete="off"
                />
                <button
                  type="button"
                  className={`vc-mic ${listening ? "live" : ""}`}
                  onClick={listening ? stopListening : startListening}
                  aria-pressed={listening}
                  aria-label={listening ? t("Stop listening", "إيقاف الاستماع") : t("Speak to the concierge", "تحدث إلى المساعد")}
                  title={listening ? t("Stop listening", "إيقاف الاستماع") : t("Speak", "تحدث")}
                >
                  <MicIcon />
                </button>
                <button
                  type="submit"
                  className="vc-send"
                  disabled={!input.trim() || thinking}
                  aria-label={t("Send message", "إرسال رسالة")}
                >
                  <SendIcon />
                </button>
              </form>
              <p className="vc-note">
                {t("Answers come from the 12 listings in this demo. Voice needs Chrome or Edge.", "الإجابات من 12 سيارة في هذه التجربة. الصوت يحتاج Chrome أو Edge.")}
                <span> ⌘K</span>
              </p>
            </div>
          ) : (
            <div id="vc-panel-write" role="tabpanel" aria-labelledby="vc-tab-write" className="vc-studio">
              <label className="vc-field">
                <span>{t("Car", "السيارة")}</span>
                <select value={slug} onChange={(e) => setSlug(e.target.value)}>
                  {CARS.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.year} {c.brand} {c.model} · {money(c.price)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="vc-field-row">
                <label className="vc-field">
                  <span>{t("Format", "الصيغة")}</span>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as DraftKind)}
                  >
                    {DRAFT_KINDS.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="vc-field">
                  <span>{t("Tone", "النبرة")}</span>
                  <select value={tone} onChange={(e) => setTone(e.target.value as Tone)}>
                    {TONES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <button type="button" className="vc-generate" onClick={generate}>
                <PenIcon />
                {output ? t("Write it again", "أعد الكتابة") : t("Write it", "اكتب")}
              </button>

              {output ? (
                <div className="vc-output">
                  <textarea readOnly value={output} aria-label="Generated draft" />
                  <div className="vc-output-actions">
                    <button type="button" onClick={copyDraft}>{t("Copy", "نسخ")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("chat");
                        send(`tell me about the ${car.brand} ${car.model}`);
                      }}
                    >{t("Ask about this car", "اسأل عن هذه السيارة")}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="vc-studio-note">
                  Drafts use the real price, specs and stock of the car you pick — a listing
                  blurb, a caption, an email to the dealer or a negotiation message. Edit it
                  before you send it.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {voiceOpen && (
        <VoiceAgent
          onClose={() => {
            setVoiceOpen(false);
          }}
        />
      )}
    </>
  );
}

function SparkIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
      <path
        d="M12 3.5l1.7 4.6 4.6 1.7-4.6 1.7L12 16.1l-1.7-4.6L5.7 9.8l4.6-1.7L12 3.5Z"
        fill="currentColor"
      />
      <path
        d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"
        fill="currentColor"
        opacity=".7"
      />
    </svg>
  );
}

function PenIcon() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
      <path
        d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WaveIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
      <path
        d="M4 12h2M8 8v8M12 5v14M16 8v8M20 12h-2"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M4 12 20 4l-4.5 16-3.2-6.4L4 12Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4v-5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {muted ? (
        <path d="m16 9.5 4 5M20 9.5l-4 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      ) : (
        <path
          d="M15.5 9a4 4 0 0 1 0 6M18 6.6a7.4 7.4 0 0 1 0 10.8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
      <path
        d="M7 17 17 7M9 7h8v8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
