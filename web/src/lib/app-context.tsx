import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import type { Lang } from "../api/types";
import { STRINGS, isRtl, type StringKey } from "../i18n/strings";
import { api } from "../api/client";

type ToastKind = "success" | "error" | "info";
interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
}

interface AppCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: StringKey) => string;
  rtl: boolean;
  toast: (text: string, kind?: ToastKind) => void;
}

const Ctx = createContext<AppCtx | null>(null);
const LANG_KEY = "mb.lang";

function initialLang(): Lang {
  const saved = localStorage.getItem(LANG_KEY);
  return saved === "ur" || saved === "sd" || saved === "en" ? saved : "en";
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const rtl = isRtl(lang);

  useEffect(() => {
    document.documentElement.lang = lang === "sd" ? "sd" : lang;
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    document.documentElement.dataset.lang = lang;
  }, [lang, rtl]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem(LANG_KEY, l);
    // Persist the preference server-side too (best effort; the UI already switched).
    api.updateLanguage(l).catch(() => undefined);
  }, []);

  const toast = useCallback((text: string, kind: ToastKind = "info") => {
    const id = nextId.current++;
    setToasts((ts) => [...ts, { id, kind, text }]);
    window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 5200);
  }, []);

  const value = useMemo<AppCtx>(
    () => ({ lang, setLang, t: (k) => STRINGS[lang][k] ?? STRINGS.en[k], rtl, toast }),
    [lang, setLang, rtl, toast],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        <AnimatePresence>
          {toasts.map((tst) => (
            <motion.div
              key={tst.id}
              className={`toast toast-${tst.kind}`}
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
            >
              {tst.kind === "success" ? <CheckCircle2 size={18} /> : tst.kind === "error" ? <AlertTriangle size={18} /> : <Info size={18} />}
              <span>{tst.text}</span>
              <button className="icon-btn" aria-label="Dismiss" onClick={() => setToasts((ts) => ts.filter((x) => x.id !== tst.id))}>
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}

export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp must be used inside AppProvider");
  return c;
}

/** True when the user asked the OS for reduced motion. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const fn = () => setReduced(mq.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return reduced;
}

let webglCache: boolean | null = null;
/** Detect WebGL support once; 3D scenes fall back to static art without it. */
export function hasWebGL(): boolean {
  if (webglCache !== null) return webglCache;
  try {
    const c = document.createElement("canvas");
    webglCache = !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    webglCache = false;
  }
  return webglCache;
}

/** Heuristic for low-power devices: fewer particles / lower DPR. */
export function isLowPower(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
}
