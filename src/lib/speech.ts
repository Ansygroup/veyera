interface RecognitionAlternative {
  transcript: string;
}

interface RecognitionResult {
  isFinal: boolean;
  0?: RecognitionAlternative;
}

interface RecognitionEvent {
  resultIndex: number;
  results: { length: number; [index: number]: RecognitionResult };
}

interface RecognitionError {
  error: string;
}

interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: RecognitionError) => void) | null;
  onend: (() => void) | null;
}

type RecognitionCtor = new () => Recognition;

const ctor = (): RecognitionCtor | undefined => {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export const speechSupported = () => !!ctor();

export const ttsSupported = () =>
  typeof window !== "undefined" && "speechSynthesis" in window;

export interface Listener {
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function createListener(handlers: {
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onError?: (code: string) => void;
  onEnd?: () => void;
}): Listener | null {
  const Ctor = ctor();
  if (!Ctor) return null;
  const recognition = new Ctor();
  recognition.lang = "en-US";
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let interim = "";
    let final = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      const says = result?.[0]?.transcript ?? "";
      if (result.isFinal) final += says;
      else interim += says;
    }
    if (interim) handlers.onInterim?.(interim);
    if (final.trim()) handlers.onFinal(final.trim());
  };
  recognition.onerror = (event) => handlers.onError?.(event.error);
  recognition.onend = () => handlers.onEnd?.();

  return {
    start: () => {
      try {
        recognition.start();
      } catch {
        /* already running */
      }
    },
    stop: () => recognition.stop(),
    abort: () => recognition.abort(),
  };
}

export function speak(
  text: string,
  handlers?: { onEnd?: () => void; onStart?: () => void },
) {
  if (!ttsSupported()) {
    handlers?.onEnd?.();
    return;
  }
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = 1.03;
  utterance.pitch = 1;
  const voices = synth.getVoices();
  const preferred =
    voices.find((v) => /en-US/i.test(v.lang) && /natural|google|samantha/i.test(v.name)) ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en"));
  if (preferred) utterance.voice = preferred;
  if (handlers?.onStart) utterance.onstart = handlers.onStart;
  if (handlers?.onEnd) {
    utterance.onend = handlers.onEnd;
    utterance.onerror = handlers.onEnd;
  }
  synth.speak(utterance);
}

export const stopSpeaking = () => {
  if (ttsSupported()) window.speechSynthesis.cancel();
};
