import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { useI18n } from "../lib/i18n";
import { answer } from "../lib/agent";
import {
  createListener,
  speak,
  speechSupported,
  stopSpeaking,
  ttsSupported,
  type Listener,
} from "../lib/speech";

type Phase = "idle" | "listening" | "thinking" | "speaking";

interface Turn {
  id: number;
  role: "you" | "veyra";
  text: string;
}

export default function VoiceAgent({ onClose }: { onClose: () => void }) {
  const { saved, compare, prefs, orders } = useStore();
  const { t, lang } = useI18n();
  const [phase, setPhase] = useState<Phase>("idle");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [handsFree, setHandsFree] = useState(true);
  const [voiceOn, setVoiceOn] = useState(true);

  const alive = useRef(true);
  const listener = useRef<Listener | null>(null);
  const finalized = useRef(false);
  const stopped = useRef(false);
  const handsRef = useRef(handsFree);
  handsRef.current = handsFree;
  const voiceRef = useRef(voiceOn);
  voiceRef.current = voiceOn;
  const ctxRef = useRef({ saved, compare, name: prefs.name, orders, lang });
  ctxRef.current = { saved, compare, name: prefs.name, orders, lang };
  const beginRef = useRef<() => void>(() => {});
  const orbRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const timers = useRef<number[]>([]);

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  const stopAll = useCallback(() => {
    clearTimers();
    stopped.current = true;
    listener.current?.abort();
    listener.current = null;
    stopSpeaking();
    setPhase("idle");
    setInterim("");
  }, []);

  const end = useCallback(() => {
    alive.current = false;
    clearTimers();
    listener.current?.abort();
    listener.current = null;
    stopSpeaking();
    onClose();
  }, [onClose]);

  const runTurn = useCallback((text: string) => {
    setTurns((t) => [...t, { id: Date.now(), role: "you", text }]);
    setPhase("thinking");
    const timer = window.setTimeout(() => {
      if (!alive.current) return;
      const result = answer(text, ctxRef.current);
      setTurns((t) => [...t, { id: Date.now() + 1, role: "veyra", text: result.text }]);
      if (!voiceRef.current || !ttsSupported()) {
        setPhase("idle");
        return;
      }
      setPhase("speaking");
      speak(result.text, {
        onEnd: () => {
          if (!alive.current) return;
          if (handsRef.current) {
            const next = window.setTimeout(() => beginRef.current(), 500);
            timers.current.push(next);
          } else {
            setPhase("idle");
          }
        },
      });
    }, 420);
    timers.current.push(timer);
  }, []);

  const begin = useCallback(() => {
    alive.current = true;
    if (!speechSupported()) {
      setError(t("Voice input needs Chrome or Edge. Typing works everywhere.", "إدخال الصوت يحتاج Chrome أو Edge. المحادثة النصية تعمل everywhere."));
      setPhase("idle");
      return;
    }
    stopSpeaking();
    clearTimers();
    finalized.current = false;
    stopped.current = false;
    setError(null);
    setInterim("");
    setPhase("listening");
    const l = createListener({
      onInterim: (t) => setInterim(t),
      onFinal: (t) => {
        finalized.current = true;
        listener.current = null;
        setInterim("");
        runTurn(t);
      },
      onError: (code) => {
        finalized.current = true;
        listener.current = null;
        setPhase("idle");
        setInterim("");
        setError(
          code === "not-allowed" || code === "service-not-allowed"
            ? t("Microphone access is blocked. Allow it for this site, then tap again.", "الوصول للميكروفون محظور. امنح الإذن ثم اضغط مجددًا.")
            : code === "no-speech"
              ? t("I didn't hear anything. Tap the orb and try again.", "لم أسمع أي شيء. اضغط على الكرة وحاول مجددًا.")
              : t("Voice input failed here. You can type in the chat instead.", "فشل إدخال الصوت. يمكنك الكتابة في المحادثة.")
        );
      },
      onEnd: () => {
        listener.current = null;
        if (!finalized.current && !stopped.current) {
          setPhase("idle");
          setInterim("");
          setError(t("I didn't catch that — tap the orb and speak again.", "لم أفهم — اضغط على الكرة وتحدث مجددًا."));
        }
      },
    });
    if (!l) {
      setError(t("Voice input is unavailable in this browser.", "إدخال الصوت غير متاح في هذا المتصفح."));
      setPhase("idle");
      return;
    }
    listener.current = l;
    l.start();
  }, [runTurn]);

  beginRef.current = begin;

  useEffect(() => {
    alive.current = true;
    previousFocus.current = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") end();
      if (e.key === "Tab") {
        const root = rootRef.current;
        if (!root) return;
        const nodes = Array.from(
          root.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);
        if (!nodes.length) return;
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    const focusTimer = window.setTimeout(() => orbRef.current?.focus(), 120);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(focusTimer);
      alive.current = false;
      listener.current?.abort();
      listener.current = null;
      clearTimers();
      stopSpeaking();
      previousFocus.current?.focus?.();
    };
  }, [end]);

  const label =
    phase === "listening"
      ? t("Listening", "أسمع")
      : phase === "thinking"
        ? t("Thinking", "أفكر")
        : phase === "speaking"
          ? t("Answering", "أجيب")
          : t("Tap to talk", "اضغط للتحدث");

  const hint =
    phase === "listening"
      ? t("Speak naturally — ask about a car, a payment or a booking.", "تحدث بشكل طبيعي — اسأل عن سيارة، قسط، أو حجز.")
      : phase === "speaking"
        ? t("You can tap the orb to interrupt.", "يمكنك الضغط على الكرة للإيقاف.")
        : phase === "thinking"
          ? t("Checking the listings.", "أبحث في المعرض.")
          : t("Tap the orb, allow the microphone, then just talk — I keep listening between answers.", "اضغط على الكرة، امنح الميكروفون، ثم تحدث — أستمر في الاستماع بين الإجابات.");

  return (
    <div
      className="voice"
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-title"
    >
      <button type="button" className="voice-close" onClick={end} aria-label={t("End voice session", "إنهاء جلسة الصوت")}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
          <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>

      <div className="voice-stage">
        <p className="eyebrow">وكيل الصوت</p>
        <h2 id="voice-title" className="voice-title">{label}</h2>

        <button
          ref={orbRef}
          type="button"
          className={`voice-orb ${phase}`}
          onClick={phase === "listening" || phase === "speaking" ? stopAll : begin}
          aria-label={phase === "listening" ? t("Stop listening", "إيقاف الاستماع") : t("Start listening", "بدء الاستماع")}
        >
          <span className="voice-ring r1" aria-hidden="true" />
          <span className="voice-ring r2" aria-hidden="true" />
          <span className="voice-core" aria-hidden="true" />
          {phase === "listening" && <span className="voice-wave" aria-hidden="true"><i /><i /><i /><i /><i /></span>}
        </button>

        <p className="voice-hint">{hint}</p>
        {error && <p className="vc-error">{error}</p>}

        <div className="voice-controls">
          <button
            type="button"
            className={handsFree ? "on" : ""}
            aria-pressed={handsFree}
            onClick={() => setHandsFree((v) => !v)}
          >
            {t("Hands-free", "بدون استخدام اليدين")} {handsFree ? t("on", "مفعّل") : t("off", "معطّل")}
          </button>
          <button
            type="button"
            className={voiceOn ? "on" : ""}
            aria-pressed={voiceOn}
            onClick={() => {
              const next = !voiceOn;
              setVoiceOn(next);
              if (!next) stopSpeaking();
            }}
          >
            {t("Spoken replies", "ردود مسموعة")}
          </button>
        </div>

        <div className="voice-captions" aria-live="polite">
          {turns.length === 0 && !interim && (
            <p className="voice-empty">
              {t('Try “book the Lumen E7 tomorrow at ten thirty”, or “what is the cheapest car?”', 'جرّب “احجز Lumen E7 غدًا في العاشرة والنصف”، أو “ما هي أرخص سيارة؟”')}
            </p>
          )}
          {turns.slice(-4).map((turn) => (
            <p key={turn.id} className={`voice-turn ${turn.role}`}>
              <span>{turn.role === "you" ? t("You", "أنت") : t("Veyera", "فييرا")}</span>
              {turn.text}
            </p>
          ))}
          {interim && (
            <p className="voice-turn you interim">
              <span>{t("You", "أنت")}</span>
              {interim}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
