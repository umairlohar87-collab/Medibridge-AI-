import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ScanLine, BadgeCheck, CircleHelp, CalendarClock, Bell, Factory, Hash, Sparkles, Pill, ShieldAlert, Stethoscope, Clock3 } from "lucide-react";
import { useApp } from "../lib/app-context";
import { api } from "../api/client";
import type { Explanation, Lang, MedicineScanResult } from "../api/types";
import { Capture, ScanProgress } from "../components/Capture";
import { Button, Disclaimer, ErrorPanel, ListenButton, Modal, Notice, PageHeader, TiltCard, stagger } from "../components/ui";
import { ReminderForm } from "../components/ReminderForm";
import { LANGUAGES } from "../i18n/strings";
import { errorText } from "../lib/useAsync";
import { engineLabel } from "../lib/format";

export default function Scanner() {
  const { t, lang } = useApp();
  const [file, setFile] = useState<Blob | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MedicineScanResult | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const analyze = async () => {
    if (!file && !text.trim()) {
      textRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    setStep(0);
    const ticker = window.setInterval(() => setStep((s) => Math.min(s + 1, 2)), 650);
    try {
      const res = await api.scanMedicine(lang, { file: text.trim() ? null : file, text });
      if (res.needs_manual_input) {
        setError(null);
        setResult(res);
        window.setTimeout(() => textRef.current?.focus(), 50);
      } else {
        setResult(res);
        window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      window.clearInterval(ticker);
      setStep(3);
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <PageHeader icon={<ScanLine size={26} />} title={t("scanMedicine")} subtitle={t("scanMedicineSub")} />

      <div className="two-col">
        <section className="glass panel" aria-label={t("scanMedicine")}>
          <Capture file={file} onFile={setFile} scanning={busy} />
          <label className="field">
            <span>{t("orTypeText")}</span>
            <textarea ref={textRef} rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("typeLabelPlaceholder")} dir="ltr" />
          </label>
          <Button className="btn-block btn-lg" loading={busy} icon={<Sparkles size={18} />} onClick={analyze} disabled={!file && !text.trim()}>
            {busy ? t("analyzing") : t("analyze")}
          </Button>
          {busy && <ScanProgress steps={["OCR", "DRAP match", t("results")]} active={step} />}
        </section>

        <div ref={resultRef} className="result-col">
          {error && <ErrorPanel message={error} onRetry={analyze} />}
          <AnimatePresence mode="wait">
            {result?.needs_manual_input && (
              <motion.div key="manual" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <Notice tone="warn" title={t("setupNeeded")}>
                  {result.notice}
                  <p className="muted small">OCR engine: {result.ocr.engine_used}. Install Tesseract or EasyOCR on the server to read photos (see README).</p>
                </Notice>
              </motion.div>
            )}
            {result && !result.needs_manual_input && <MedicineResult key={result.ocr.raw_text} result={result} />}
            {!result && !error && !busy && <EmptyState />}
          </AnimatePresence>
        </div>
      </div>
      <Disclaimer compact />
    </div>
  );
}

function EmptyState() {
  const { t } = useApp();
  return (
    <motion.div className="empty-state glass" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="pill-orbit" aria-hidden>
        <span />
        <span />
        <span />
      </div>
      <p className="muted">{t("heroBody")}</p>
    </motion.div>
  );
}

function ExpiryGauge({ status, days, date }: { status: string; days: number | null; date: string | null }) {
  const { t } = useApp();
  const label = status === "valid" ? t("expiryValid") : status === "expired" ? t("expiryExpired") : status === "expiring_soon" ? t("expirySoon") : t("expiryUnknown");
  // Fill: share of a 2-year window remaining (purely a visual cue for the real days value).
  const pct = days === null ? 0 : Math.max(0, Math.min(1, days / 730));
  const C = 2 * Math.PI * 34;
  return (
    <div className={`expiry expiry-${status}`}>
      <svg viewBox="0 0 80 80" className="gauge" aria-hidden>
        <circle cx="40" cy="40" r="34" className="gauge-track" />
        <motion.circle
          cx="40"
          cy="40"
          r="34"
          className="gauge-fill"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C * (1 - (status === "expired" ? 1 : pct)) }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div>
        <strong>{label}</strong>
        <p className="muted">
          {date ? `${t("expires")}: ${date}` : "—"}
          {days !== null && ` · ${Math.abs(days)} ${days >= 0 ? t("daysLeft") : t("daysAgo")}`}
        </p>
      </div>
    </div>
  );
}

function MedicineResult({ result }: { result: MedicineScanResult }) {
  const { t, lang } = useApp();
  const med = result.medicine;
  const [viewLang, setViewLang] = useState<Lang>(lang);
  const [explanation, setExplanation] = useState<Explanation>(result.simplified_explanation);
  const [loadingLang, setLoadingLang] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);

  useEffect(() => {
    setViewLang(lang);
    setExplanation(result.simplified_explanation);
  }, [result, lang]);

  const switchLang = async (l: Lang) => {
    setViewLang(l);
    if (l === result.simplified_explanation.language) {
      setExplanation(result.simplified_explanation);
      return;
    }
    setLoadingLang(true);
    try {
      if (med.medicine_id) {
        const d = await api.medicine(med.medicine_id, l);
        setExplanation(d.simplified_explanation);
      } else {
        const r = await api.scanMedicine(l, { text: result.ocr.raw_text, save: false });
        setExplanation(r.simplified_explanation);
      }
    } finally {
      setLoadingLang(false);
    }
  };

  const sections = [
    { key: "uses", label: t("usesLabel"), icon: Stethoscope, text: explanation.uses },
    { key: "dosage", label: t("dosageLabel"), icon: Clock3, text: explanation.dosage },
    { key: "precautions", label: t("precautionsLabel"), icon: ShieldAlert, text: explanation.precautions },
    { key: "side", label: t("sideEffectsLabel"), icon: Pill, text: explanation.side_effects },
  ];
  const ttsText = [med.brand_name, explanation.uses, explanation.dosage, explanation.precautions].join(". ");
  const rtlText = viewLang !== "en";

  return (
    <motion.div className="result" variants={stagger.container} initial="hidden" animate="show" exit={{ opacity: 0 }}>
      {result.is_demo_sample && (
        <motion.div variants={stagger.item}>
          <Notice tone="warn">{t("demoSample")}</Notice>
        </motion.div>
      )}
      <motion.div variants={stagger.item}>
        <TiltCard className="med-hero" intensity={6}>
          <div className="med-hero-top">
            <div className={`match-badge ${med.matched ? "ok" : "unknown"}`}>
              {med.matched ? <BadgeCheck size={16} /> : <CircleHelp size={16} />}
              {med.matched ? t("matched") : t("notMatched")}
            </div>
            <span className="muted small">
              {t("ocrEngine")}: {engineLabel(result.ocr.engine_used, t)}
            </span>
          </div>
          <h2 className="med-name" dir="ltr">
            {med.brand_name}
          </h2>
          <p className="med-generic" dir="ltr">
            {med.generic_name}
          </p>
          <div className="med-meta">
            {med.category && <span className="chip">{med.category}</span>}
            {med.manufacturer && (
              <span className="chip" dir="ltr">
                <Factory size={13} /> {med.manufacturer}
              </span>
            )}
            {med.drap_reg_no && (
              <span className="chip" dir="ltr">
                <Hash size={13} /> {med.drap_reg_no}
              </span>
            )}
            {result.ocr.batch_number && (
              <span className="chip" dir="ltr">
                {t("batch")}: {result.ocr.batch_number}
              </span>
            )}
          </div>
          <div className="match-meter" aria-label={`${t("confidence")} ${Math.round(med.match_score)}%`}>
            <span>{t("confidence")}</span>
            <div className="meter">
              <motion.i initial={{ width: 0 }} animate={{ width: `${Math.min(100, med.match_score)}%` }} transition={{ duration: 1, ease: "easeOut" }} />
            </div>
            <span>{Math.round(med.match_score)}%</span>
          </div>
        </TiltCard>
      </motion.div>

      <motion.div variants={stagger.item} className="glass panel">
        <ExpiryGauge status={result.ocr.expiry.status} days={result.ocr.expiry.days_remaining} date={result.ocr.expiry.parsed_date} />
      </motion.div>

      <motion.div variants={stagger.item} className="glass panel">
        <div className="panel-head">
          <div className="seg" role="tablist" aria-label={t("readIn")}>
            {LANGUAGES.map((l) => (
              <button key={l.code} role="tab" aria-selected={viewLang === l.code} className={viewLang === l.code ? "active" : ""} onClick={() => switchLang(l.code)}>
                {l.native}
              </button>
            ))}
          </div>
          <ListenButton text={ttsText} lang={viewLang} small />
        </div>
        <div className={`explain-grid ${loadingLang ? "is-loading" : ""}`} dir={rtlText ? "rtl" : "ltr"} lang={viewLang}>
          {sections.map((s) => (
            <article key={s.key} className={`explain explain-${s.key}`}>
              <h3>
                <s.icon size={16} aria-hidden /> {s.label}
              </h3>
              <p>{s.text}</p>
            </article>
          ))}
        </div>
      </motion.div>

      <motion.div variants={stagger.item} className="row-actions">
        <Button icon={<Bell size={18} />} onClick={() => setReminderOpen(true)}>
          {t("setReminder")}
        </Button>
        {result.record_id && (
          <span className="chip chip-ok">
            <CalendarClock size={13} /> {t("savedRecords")} · {t("encrypted")}
          </span>
        )}
      </motion.div>

      <Modal open={reminderOpen} onClose={() => setReminderOpen(false)} title={t("setReminder")}>
        <ReminderForm initial={{ medicine_name: med.brand_name, dosage_text: "1 tablet" }} onCreated={() => setReminderOpen(false)} />
      </Modal>
    </motion.div>
  );
}
