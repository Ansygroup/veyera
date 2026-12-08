import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { DriveSlot, Order, Prefs } from "./types";
import { USE_BACKEND, apiGet, apiPost, apiDelete } from "./lib/api";

const KEY = "veyra.demo.v1";

interface Persisted {
  saved: string[];
  compare: string[];
  drives: DriveSlot[];
  orders: Order[];
  prefs: Prefs;
  pro: boolean;
}

const defaults: Persisted = {
  saved: ["velden-placeholder"],
  compare: [],
  drives: [],
  orders: [],
  prefs: {
    name: "Alex Moreno",
    location: "Denver, CO",
    units: "km",
    priceAlerts: true,
    weeklyDigest: false,
  },
  pro: false,
};

const initial: Persisted = {
  ...defaults,
  saved: [
    "vantis-gt-r",
    "lumen-e7",
    "kestrel-r",
    "rosso-spider",
  ],
  compare: ["lumen-e7", "sarek-terra-x5", "vantis-rs"],
  drives: [
    {
      id: "d1",
      slug: "vantis-gt-r",
      date: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10),
      slot: "10:30",
    },
    {
      id: "d2",
      slug: "lumen-e7",
      date: new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10),
      slot: "14:00",
    },
  ],
};

interface Store extends Persisted {
  toggleSaved: (slug: string) => void;
  isSaved: (slug: string) => boolean;
  toggleCompare: (slug: string) => void;
  inCompare: (slug: string) => boolean;
  clearCompare: () => void;
  bookDrive: (slug: string, date: string, slot: string) => void;
  cancelDrive: (id: string) => void;
  reserve: (payload: {
    slug: string;
    deposit: number;
    monthly: number;
    months: number;
    apr: number;
    down: number;
  }) => void;
  advanceOrder: (id: string) => void;
  cancelOrder: (id: string) => void;
  setPrefs: (patch: Partial<Prefs>) => void;
  setPro: (on: boolean) => void;
  reset: () => void;
  toast: string | null;
  notify: (msg: string) => void;
}

const Ctx = createContext<Store | null>(null);

const list = <T,>(value: unknown, fallback: T[]): T[] =>
  Array.isArray(value) ? (value as T[]) : fallback;

const read = (): Persisted => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initial;
    const parsed = JSON.parse(raw) as Partial<Persisted>;
    return {
      ...initial,
      ...parsed,
      // Older or hand-edited storage can hold nulls; never let one crash the app.
      saved: list(parsed.saved, initial.saved),
      compare: list(parsed.compare, initial.compare).slice(0, 3),
      drives: list(parsed.drives, initial.drives),
      orders: list(parsed.orders, initial.orders),
      prefs: { ...initial.prefs, ...(parsed.prefs ?? {}) },
      pro: typeof parsed.pro === "boolean" ? parsed.pro : initial.pro,
    };
  } catch {
    return initial;
  }
};

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<Persisted>(read);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const stateRef = useRef<Persisted>(state);
  const dirtyVersionRef = useRef(0);
  // Monotonic version of local mutations. Hydration captures the value at
  // start and only applies server data if no mutation happened in between,
  // so an in-flight edit is never clobbered while divergence can still heal.
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage may be unavailable; the demo still works in memory */
    }
  }, [state]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  // Partial hydration: apply each endpoint that succeeds instead of
  // aborting the whole hydration when one fails. Reused on mount and on
  // tab focus to heal divergence.
  const hydrate = useCallback(async () => {
    if (!USE_BACKEND) return;
    const versionAtStart = dirtyVersionRef.current;
    try {
      const results = await Promise.allSettled([
        apiGet<string[]>("/api/saved"),
        apiGet<string[]>("/api/compare"),
        apiGet<any[]>("/api/drives"),
        apiGet<any[]>("/api/orders"),
      ]);
      // Don't clobber an edit that happened while we were fetching.
      if (dirtyVersionRef.current !== versionAtStart) return;
      setState((s) => {
        const next = { ...s };
        if (results[0].status === "fulfilled") next.saved = results[0].value;
        if (results[1].status === "fulfilled")
          next.compare = (results[1].value as string[]).slice(0, 3);
        if (results[2].status === "fulfilled") next.drives = results[2].value;
        if (results[3].status === "fulfilled") next.orders = results[3].value;
        return next;
      });
    } catch {
      /* backend unreachable; keep local state */
    }
  }, []);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Re-hydrate when the tab regains focus to heal divergence.
  useEffect(() => {
    if (!USE_BACKEND) return;
    const onVis = () => {
      if (document.visibilityState === "visible") void hydrate();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [hydrate]);

  // Surface a failed sync to the user and re-hydrate to recover.
  const syncFail = useCallback(
    (msg: string) => {
      notify(msg);
      void hydrate();
    },
    [notify, hydrate],
  );

  const value = useMemo<Store>(() => {
    const patch = (p: Partial<Persisted>) => setState((s) => ({ ...s, ...p }));
    return {
      ...state,
      toast,
      notify,
      isSaved: (slug) => state.saved.includes(slug),
      toggleSaved: (slug) => {
        dirtyVersionRef.current += 1;
        const wasSaved = stateRef.current.saved.includes(slug);
        setState((s) => ({
          ...s,
          saved: s.saved.includes(slug)
            ? s.saved.filter((x) => x !== slug)
            : [slug, ...s.saved],
        }));
        if (USE_BACKEND) {
          (wasSaved
            ? apiDelete(`/api/saved/${encodeURIComponent(slug)}`, { "X-Request-Id": crypto.randomUUID() })
            : apiPost("/api/saved", { slug }, { "X-Request-Id": crypto.randomUUID() })
          )
            .then(() => {})
            .catch(() => syncFail("Couldn't sync saved cars — retrying"));
        }
      },
      inCompare: (slug) => state.compare.includes(slug),
      toggleCompare: (slug) => {
        if (!stateRef.current.compare.includes(slug) && stateRef.current.compare.length >= 3) {
          notify("Compare holds three cars — remove one first");
          return;
        }
        dirtyVersionRef.current += 1;
        const wasIn = stateRef.current.compare.includes(slug);
        if (wasIn) {
          if (USE_BACKEND)
            apiDelete(`/api/compare/${encodeURIComponent(slug)}`, { "X-Request-Id": crypto.randomUUID() }).catch(() =>
              syncFail("Couldn't sync compare tray — retrying"),
            );
        } else if (stateRef.current.compare.length < 3) {
          if (USE_BACKEND)
            apiPost("/api/compare", { slug }, { "X-Request-Id": crypto.randomUUID() }).catch(() =>
              syncFail("Couldn't sync compare tray — retrying"),
            );
        }
        setState((s) => {
          if (s.compare.includes(slug)) {
            return { ...s, compare: s.compare.filter((x) => x !== slug) };
          }
          if (s.compare.length >= 3) return s;
          return { ...s, compare: [...s.compare, slug] };
        });
      },
      clearCompare: () => {
        dirtyVersionRef.current += 1;
        if (USE_BACKEND)
          stateRef.current.compare.forEach((c) =>
            apiDelete(`/api/compare/${encodeURIComponent(c)}`, { "X-Request-Id": crypto.randomUUID() }).catch(() =>
              syncFail("Couldn't sync compare tray — retrying"),
            ),
          );
        patch({ compare: [] });
      },
      bookDrive: (slug, date, slot) => {
        dirtyVersionRef.current += 1;
        const id = Math.random().toString(36).slice(2, 9);
        setState((s) => ({
          ...s,
          drives: [...s.drives, { id, slug, date, slot }],
        }));
        if (USE_BACKEND)
          apiPost("/api/drives", { id, slug, date, slot }, { "X-Request-Id": crypto.randomUUID() }).catch(() =>
            syncFail("Couldn't sync test drive — retrying"),
          );
      },
      cancelDrive: (id) => {
        dirtyVersionRef.current += 1;
        setState((s) => ({ ...s, drives: s.drives.filter((d) => d.id !== id) }));
        if (USE_BACKEND)
          apiDelete(`/api/drives/${encodeURIComponent(id)}`, { "X-Request-Id": crypto.randomUUID() }).catch(() =>
            syncFail("Couldn't sync test drive — retrying"),
          );
      },
      reserve: (p) => {
        dirtyVersionRef.current += 1;
        const id = "DR-" + Math.floor(100000 + Math.random() * 899999);
        setState((s) => ({
          ...s,
          orders: [{ id, placed: new Date().toISOString(), status: "Reserved", ...p }, ...s.orders],
        }));
        if (USE_BACKEND)
          apiPost("/api/orders", { id, ...p }, { "X-Request-Id": crypto.randomUUID() }).catch(() =>
            syncFail("Couldn't sync reservation — retrying"),
          );
      },
      advanceOrder: (id) => {
        dirtyVersionRef.current += 1;
        setState((s) => ({
          ...s,
          orders: s.orders.map((o) =>
            o.id === id
              ? {
                  ...o,
                  status:
                    o.status === "Reserved"
                      ? "Paperwork"
                      : "Delivery",
                }
              : o,
          ),
        }));
        if (USE_BACKEND)
          apiPost(`/api/orders/${encodeURIComponent(id)}/advance`, {}, { "X-Request-Id": crypto.randomUUID() }).catch(() =>
            syncFail("Couldn't sync order — retrying"),
          );
      },
      cancelOrder: (id) => {
        dirtyVersionRef.current += 1;
        setState((s) => ({ ...s, orders: s.orders.filter((o) => o.id !== id) }));
        if (USE_BACKEND)
          apiDelete(`/api/orders/${encodeURIComponent(id)}`, { "X-Request-Id": crypto.randomUUID() }).catch(() =>
            syncFail("Couldn't sync order — retrying"),
          );
      },
      setPrefs: (p) => {
        dirtyVersionRef.current += 1;
        setState((s) => ({ ...s, prefs: { ...s.prefs, ...p } }));
      },
      setPro: (on) => {
        dirtyVersionRef.current += 1;
        patch({ pro: on });
      },
      reset: () => {
        dirtyVersionRef.current += 1;
        localStorage.removeItem(KEY);
        setState(initial);
      },
    };
  }, [state, toast, notify, hydrate, syncFail]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
};