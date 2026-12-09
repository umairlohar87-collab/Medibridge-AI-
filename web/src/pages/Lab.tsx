import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FlaskConical, Sparkles, ArrowDown, ArrowUp, Check } from "lucide-react";
import { useApp } from "../lib/app-context";
import { api } from "../api/client";
import type { Biomarker, LabResult } from "../api/types";
import { Capture, ScanProgress } from "../components/Capture";
import { Button, Disclaimer, ErrorPanel, ListenButton, Notice, PageHeader, TiltCard, stagger } from "../components/ui";
import { errorText } from "../lib/useAsync";

/** Parse "12 - 16.5 g/dL" into numbers. */
export function parseRange(ref: string): [number, number] | null {
  const m = ref.match(/(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** Position (0..1) of a value on a track where the normal band spans 0.25..0.75. */
export function rangePosition(value: number, low: number, high: number): number {
  const span = high - low || 1;
  const p = 0.25 + ((value - low) / span) * 0.5;
  return Math.max(0.02, Math.min(0.98, p));
}

export default function Lab() {
  const { t, lang } = useApp();
  const [file, setFile] = useState<Blob | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LabResult | null>(null);

  const analyze = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    setStep(0);
    const ticker = window.setInterval(() => setStep((s) => Math.min(s + 1, 2)), 600);
    try {
      setResult(await api.scanLab(lang, { file: text.trim() ? null : file, text }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      window.clearInterval(ticker);
      setBusy(false);
    }
  };

  const counts = result
    ? {
        normal: result.biomarkers.filter((b) => b.status === "normal").length,
        high: result.biomarkers.filter((b) => b.status === "high").length,
        low: result.biomarkers.filter((b) => b.status === "low").length,
      }
    : null;

  return (
    <div className="page">
      <PageHeader icon={<FlaskConical size={26} />} title={t("labReport")} subtitle={t("labReportSub")} />
      <div className="two-col">
        <section className="glass panel">
          <Capture file={file} onFile={setFile} scanning={busy} variant="document" />
          <label className="field">
            <span>{t("pasteLabText")}</span>
            <textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("labPlaceholder")} dir="ltr" />
          </label>
          <Button className="btn-block btn-lg" loading={busy} icon={<Sparkles size={18} />} onClick={analyze} disabled={!file && !text.trim()}>
            {busy ? t("analyzing") : t("analyze")}
          </Button>
          {busy && <ScanProgress steps={["OCR", t("biomarkers"), t("results")]} active={step} />}
        </section>

        <div className="result-col">
          {error && <ErrorPanel message={error} onRetry={analyze} />}
          <AnimatePresence mode="wait">
            {result && (
              <motion.div key={result.ocr.raw_text} className="result" variants={stagger.container} initial="hidden" animate="show" exit={{ opacity: 0 }}>
                {result.needs_manual_input && (
                  <motion.div variants={stagger.item}>
                    <Notice tone="warn" title={t("setupNeeded")}>
                      {result.notice}
                    </Notice>
                  </motion.div>
                )}
                {result.is_demo_sample && (
                  <motion.div variants={stagger.item}>
                    <Notice tone="warn">{t("demoSample")}</Notice>
                  </motion.div>
                )}
                <motion.div variants={stagger.item}>
                  <Notice tone="info">{t("notDiagnosis")}</Notice>
                </motion.div>
                {counts && result.biomarkers.length > 0 && (
                  <motion.div variants={stagger.item} className="glass panel lab-summary">
                    <Donut normal={counts.normal} high={counts.high} low={counts.low} />
                    <div>
                      <p className="lab-summary-text" lang={lang}>
                        {result.summary}
                      </p>
                      <div className="legend">
                        <span className="lg lg-normal">
                          {t("normal")} · {counts.normal}
                        </span>
                        <span className="lg lg-high">
                          {t("high")} · {counts.high}
                        </span>
                        <span className="lg lg-low">
                          {t("low")} · {counts.low}
                        </span>
                      </div>
                      <ListenButton text={result.tts_script} small />
                    </div>
                  </motion.div>
                )}
                {result.biomarkers.length === 0 && !result.needs_manual_input && (
                  <motion.div variants={stagger.item}>
                    <Notice tone="warn">{result.summary}</Notice>
                  </motion.div>
                )}
                <div className="bio-grid">
                  {result.biomarkers.map((b, i) => (
                    <motion.div key={`${b.test_name}-${i}`} variants={stagger.item}>
                      <BiomarkerCard b={b} />
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <Disclaimer compact />
    </div>
  );
}

function Donut({ normal, high, low }: { normal: number; high: number; low: number }) {
  const total = normal + high + low || 1;
  const R = 42;
  const C = 2 * Math.PI * R;
  const segs = [
    { v: normal, cls: "seg-normal" },
    { v: high, cls: "seg-high" },
    { v: low, cls: "seg-low" },
  ];
  let offset = 0;
  return (
    <svg viewBox="0 0 110 110" className="donut" role="img" aria-label={`${normal} normal, ${high} high, ${low} low`}>
      <circle cx="55" cy="55" r={R} className="donut-track" />
      {segs.map((s, i) => {
        const len = (s.v / total) * C;
        const el = (
          <motion.circle
            key={i}
            cx="55"
            cy="55"
            r={R}
            className={s.cls}
            strokeDasharray={`${len} ${C - len}`}
            initial={{ strokeDashoffset: C }}
            animate={{ strokeDashoffset: -offset }}
            transition={{ duration: 1.1, delay: i * 0.15, ease: "easeOut" }}
          />
        );
        offset += len;
        return el;
      })}
      <text x="55" y="52" textAnchor="middle" className="donut-num">
        {normal + high + low}
      </text>
      <text x="55" y="68" textAnchor="middle" className="donut-cap">
        tests
      </text>
    </svg>
  );
}

function BiomarkerCard({ b }: { b: Biomarker }) {
  const { t, lang } = useApp();
  const range = parseRange(b.reference_range);
  const pos = range ? rangePosition(b.value, range[0], range[1]) : 0.5;
  const Icon = b.status === "high" ? ArrowUp : b.status === "low" ? ArrowDown : Check;
  return (
    <TiltCard className={`bio-card bio-${b.status}`} intensity={6}>
      <div className="bio-head">
        <h3 dir="ltr">{b.test_name}</h3>
        <span className={`status-pill st-${b.status}`}>
          <Icon size={13} aria-hidden /> {t(b.status)}
        </span>
      </div>
      <div className="bio-value" dir="ltr">
        {b.value.toLocaleString()} <small>{b.unit}</small>
      </div>
      <div className="range-track" aria-label={`${t("referenceRange")}: ${b.reference_range}`}>
        <span className="zone zone-low" />
        <span className="zone zone-normal" />
        <span className="zone zone-high" />
        <motion.span className="marker" initial={{ left: "50%" }} animate={{ left: `${pos * 100}%` }} transition={{ type: "spring", stiffness: 90, damping: 14 }} />
      </div>
      <div className="range-labels muted small" dir="ltr">
        <span>{range?.[0]}</span>
        <span>
          {t("referenceRange")}: {b.reference_range}
        </span>
        <span>{range?.[1]}</span>
      </div>
      <p className="bio-explain" dir={lang === "en" ? "ltr" : "rtl"} lang={lang}>
        {b.explanation}
      </p>
    </TiltCard>
  );
}
