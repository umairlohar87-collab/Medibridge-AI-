import { forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { motion, useMotionValue, useSpring, useTransform, AnimatePresence } from "framer-motion";
import { AlertTriangle, Loader2, ShieldCheck, Volume2, Square, X, RefreshCw } from "lucide-react";
import { useApp, usePrefersReducedMotion } from "../lib/app-context";
import { api, audioUrl } from "../api/client";
import type { Lang } from "../api/types";

/** Glass card with optional pointer-driven 3D tilt and glare. */
export function TiltCard({
  children,
  className = "",
  intensity = 10,
  as = "div",
  ...rest
}: {
  children: ReactNode;
  className?: string;
  intensity?: number;
  as?: "div" | "article" | "section";
} & React.HTMLAttributes<HTMLElement>) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const mx = useMotionValue(0.5);
  const my = useMotionValue(0.5);
  const rx = useSpring(useTransform(my, [0, 1], [intensity, -intensity]), { stiffness: 220, damping: 20 });
  const ry = useSpring(useTransform(mx, [0, 1], [-intensity, intensity]), { stiffness: 220, damping: 20 });
  const glareX = useTransform(mx, [0, 1], ["0%", "100%"]);
  const glareY = useTransform(my, [0, 1], ["0%", "100%"]);
  const glareBg = useTransform([glareX, glareY], ([x, y]) => `radial-gradient(400px circle at ${x} ${y}, rgba(255,255,255,.12), transparent 45%)`);
  const Comp = motion[as] as typeof motion.div;

  return (
    <Comp
      ref={ref as React.Ref<HTMLDivElement>}
      className={`glass tilt ${className}`}
      style={reduced ? undefined : { rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onPointerMove={(e) => {
        if (reduced || e.pointerType === "touch") return;
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        mx.set((e.clientX - r.left) / r.width);
        my.set((e.clientY - r.top) / r.height);
      }}
      onPointerLeave={() => {
        mx.set(0.5);
        my.set(0.5);
      }}
      whileHover={reduced ? undefined : { y: -4 }}
      {...(rest as object)}
    >
      {!reduced && (
        <motion.span
          aria-hidden
          className="glare"
          style={{ background: glareBg }}
        />
      )}
      {children}
    </Comp>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "danger" | "soft";
  loading?: boolean;
  icon?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { variant = "primary", loading, icon, children, className = "", disabled, ...rest },
  ref,
) {
  return (
    <button ref={ref} className={`btn btn-${variant} ${className}`} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <Loader2 className="spin" size={18} aria-hidden /> : icon}
      <span>{children}</span>
    </button>
  );
});

export function PageHeader({ icon, title, subtitle, actions }: { icon: ReactNode; title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <header className="page-header">
      <motion.div className="page-icon" initial={{ scale: 0.6, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 18 }}>
        {icon}
      </motion.div>
      <div className="page-titles">
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Disclaimer({ compact }: { compact?: boolean }) {
  const { t } = useApp();
  return (
    <aside className={`disclaimer ${compact ? "compact" : ""}`} role="note">
      <ShieldCheck size={18} aria-hidden />
      <p>{t("medicalDisclaimer")}</p>
    </aside>
  );
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useApp();
  return (
    <motion.div className="error-panel" role="alert" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <AlertTriangle size={20} aria-hidden />
      <p>{message}</p>
      {onRetry && (
        <Button variant="soft" icon={<RefreshCw size={16} />} onClick={onRetry}>
          {t("retry")}
        </Button>
      )}
    </motion.div>
  );
}

export function Notice({ tone = "info", children, title }: { tone?: "info" | "warn" | "danger" | "ok"; children: ReactNode; title?: string }) {
  return (
    <div className={`notice notice-${tone}`} role={tone === "danger" ? "alert" : "note"}>
      {title && <strong>{title}</strong>}
      <div>{children}</div>
    </div>
  );
}

export function Skeleton({ lines = 3, height }: { lines?: number; height?: number }) {
  return (
    <div className="skeleton-wrap" aria-hidden>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height: height ?? 14, width: `${92 - i * 13}%` }} />
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { t } = useApp();
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={onClose}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="modal glass"
            initial={{ opacity: 0, y: 40, scale: 0.94, rotateX: 12 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotateX: 0 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 300, damping: 26 }}
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.key === "Escape" && onClose()}
          >
            <div className="modal-head">
              <h2>{title}</h2>
              <button className="icon-btn" onClick={onClose} aria-label={t("close")} autoFocus>
                <X size={18} />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Reads text aloud through the backend /tts endpoint (gTTS / ElevenLabs); says so honestly when only a tone is available. */
export function ListenButton({ text, small, lang: langOverride }: { text: string; small?: boolean; lang?: Lang }) {
  const { lang: uiLang, t, toast } = useApp();
  const lang = langOverride ?? uiLang;
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setState("idle");
  };

  const play = async () => {
    if (state === "playing") return stop();
    if (!text.trim()) return;
    setState("loading");
    try {
      const res = await api.tts(text, lang);
      if (res.provider === "offline_wav_fallback" || res.provider === "mock_wav") {
        toast(t("voiceUnavailable"), "info");
        setState("idle");
        return;
      }
      const audio = new Audio(audioUrl(res));
      audioRef.current = audio;
      audio.onended = () => setState("idle");
      await audio.play();
      setState("playing");
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "error");
      setState("idle");
    }
  };

  return (
    <Button
      variant="soft"
      className={small ? "btn-sm" : ""}
      loading={state === "loading"}
      icon={state === "playing" ? <Square size={16} /> : <Volume2 size={16} />}
      onClick={play}
      aria-pressed={state === "playing"}
    >
      {state === "playing" ? t("stopAudio") : t("listenAudio")}
      {state === "playing" && (
        <span className="eq" aria-hidden>
          <i />
          <i />
          <i />
        </span>
      )}
    </Button>
  );
}

/** Animated count-up number (skips animation for reduced motion). */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const reduced = usePrefersReducedMotion();
  const mv = useMotionValue(reduced ? value : 0);
  const spring = useSpring(mv, { stiffness: 60, damping: 18 });
  const rounded = useTransform(spring, (v) => `${Math.round(v)}${suffix}`);
  useEffect(() => {
    mv.set(value);
  }, [mv, value]);
  return <motion.span>{reduced ? `${value}${suffix}` : rounded}</motion.span>;
}

export const stagger = {
  container: { hidden: {}, show: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } } },
  item: { hidden: { opacity: 0, y: 18 }, show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 260, damping: 24 } } },
};
