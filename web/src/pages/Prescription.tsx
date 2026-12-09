import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FileText, Sparkles, Sun, Sunset, Moon, Utensils, CalendarDays, AlertTriangle, BellPlus, ArrowLeft, PencilLine } from "lucide-react";
import { useApp } from "../lib/app-context";
import { api } from "../api/client";
import type { PrescriptionItem, PrescriptionResult } from "../api/types";
import { Capture } from "../components/Capture";
import { Button, Disclaimer, ErrorPanel, ListenButton, Notice, PageHeader, TiltCard, stagger } from "../components/ui";
import { errorText } from "../lib/useAsync";
import { InteractionList } from "./Interactions";
import { engineLabel, isReminderCurrent, mealKey } from "../lib/format";

type Step = 0 | 1 | 2;

export default function Prescription() {
  const { t, lang, toast } = useApp();
  const [step, setStep] = useState<Step>(0);
  const [file, setFile] = useState<Blob | null>(null);
  const [text, setText] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extract, setExtract] = useState<PrescriptionResult | null>(null);
  const [final, setFinal] = useState<PrescriptionResult | null>(null);
  const [adding, setAdding] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const read = async () => {
    setBusy(true);
    setError(null);
    try {
      // Step 1: OCR only (not saved). The user reviews the text before anything is stored.
      const res = await api.scanPrescription(lang, { file: text.trim() ? null : file, text, save: false });
      setExtract(res);
      setDraft(res.ocr.raw_text);
      setStep(1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const simplify = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.scanPrescription(lang, { corrected: draft, save: true });
      setFinal(res);
      setStep(2);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const addAll = async () => {
    if (!final) return;
    setAdding(true);
    try {
      // Skip medicines that already have an identical, still-running schedule (e.g. the button pressed twice).
      const existing = (await api.reminders(lang)).filter((r) => isReminderCurrent(r));
      const key = (name: string, times: string[]) => `${name.trim().toLowerCase()}|${[...times].sort().join(",")}`;
      const have = new Set(existing.map((r) => key(r.medicine_name, r.schedule_times)));
      const fresh = final.items.filter((it) => !have.has(key(it.medicine_name, it.schedule_times)));
      for (const it of fresh) {
        await api.createReminder(lang, {
          medicine_name: it.medicine_name,
          dosage_text: `${it.dosage_pattern} · ${it.meal_instruction}`,
          schedule_times: it.schedule_times,
          duration_days: it.duration_days,
        });
      }
      const skipped = final.items.length - fresh.length;
      toast(`${t("remindersAdded")} (${fresh.length})${skipped ? ` · ${t("remindersSkipped")} (${skipped})` : ""}`, fresh.length ? "success" : "info");
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setAdding(false);
    }
  };

  const steps = [t("step1"), t("step2"), t("step3")];

  return (
    <div className="page">
      <PageHeader icon={<FileText size={26} />} title={t("readPrescription")} subtitle={t("readPrescriptionSub")} />

      <ol className="stepper" aria-label="Steps">
        {steps.map((s, i) => (
          <li key={s} className={i < step ? "done" : i === step ? "current" : ""} aria-current={i === step ? "step" : undefined}>
            <span className="dot">{i + 1}</span>
            <span>{s}</span>
            {i < steps.length - 1 && (
              <span className="bar">
                <motion.i animate={{ scaleX: i < step ? 1 : 0 }} transition={{ duration: 0.5 }} />
              </span>
            )}
          </li>
        ))}
      </ol>

      {error && <ErrorPanel message={error} />}

      <AnimatePresence mode="wait">
        {step === 0 && (
          <motion.section key="s0" className="two-col" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}>
            <div className="glass panel">
              <Capture file={file} onFile={setFile} scanning={busy} variant="document" />
            </div>
            <div className="glass panel">
              <label className="field">
                <span>{t("orTypeText")}</span>
                <textarea ref={textRef} rows={9} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("rxPlaceholder")} dir="ltr" />
              </label>
              <Button className="btn-block btn-lg" loading={busy} icon={<Sparkles size={18} />} onClick={read} disabled={!file && !text.trim()}>
                {busy ? t("analyzing") : t("analyze")}
              </Button>
            </div>
          </motion.section>
        )}

        {step === 1 && extract && (
          <motion.section key="s1" className="glass panel" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}>
            {extract.needs_manual_input && <Notice tone="warn">{extract.notice}</Notice>}
            {extract.is_demo_sample && <Notice tone="warn">{t("demoSample")}</Notice>}
            <h2 className="section-title">
              <PencilLine size={18} aria-hidden /> {t("manualCorrectionTitle")}
            </h2>
            <p className="muted">{t("manualCorrectionHint")}</p>
            <div className="ocr-editor">
              <textarea rows={10} value={draft} onChange={(e) => setDraft(e.target.value)} dir="ltr" aria-label={t("extractedText")} placeholder={t("rxPlaceholder")} />
              <div className="ocr-meta muted small">
                {t("ocrEngine")}: {engineLabel(extract.ocr.engine_used, t)} · {extract.items.length} ✓
              </div>
            </div>
            <div className="row-actions">
              <Button variant="ghost" icon={<ArrowLeft size={18} className="flip-rtl" />} onClick={() => setStep(0)}>
                {t("retake")}
              </Button>
              <Button loading={busy} icon={<Sparkles size={18} />} onClick={simplify} disabled={!draft.trim()}>
                {t("processPrescription")}
              </Button>
            </div>
          </motion.section>
        )}

        {step === 2 && final && (
          <motion.section key="s2" initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
            {final.warnings.map((w) => (
              <Notice key={w} tone="warn">
                {w}
              </Notice>
            ))}
            {final.interactions.length > 0 && (
              <div className="glass panel danger-panel">
                <h2 className="section-title">
                  <AlertTriangle size={18} aria-hidden /> {t("interactionsFound")}
                </h2>
                <InteractionList findings={final.interactions} />
              </div>
            )}
            <div className="panel-head">
              <h2 className="section-title">{t("schedule")}</h2>
              <div className="row-actions">
                {final.tts_script && <ListenButton text={final.tts_script} small />}
                {final.items.length > 0 && (
                  <Button variant="soft" className="btn-sm" loading={adding} icon={<BellPlus size={16} />} onClick={addAll}>
                    {t("addAllReminders")}
                  </Button>
                )}
              </div>
            </div>
            <motion.div className="rx-grid" variants={stagger.container} initial="hidden" animate="show">
              {final.items.map((it, i) => (
                <motion.div key={i} variants={stagger.item}>
                  <RxCard item={it} />
                </motion.div>
              ))}
            </motion.div>
            <div className="row-actions">
              <Button
                variant="ghost"
                icon={<ArrowLeft size={18} className="flip-rtl" />}
                onClick={() => {
                  setStep(0);
                  setFile(null);
                  setText("");
                  setFinal(null);
                }}
              >
                {t("readPrescription")}
              </Button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
      <Disclaimer compact />
    </div>
  );
}

function RxCard({ item }: { item: PrescriptionItem }) {
  const { t, lang } = useApp();
  const slots: { key: string; icon: typeof Sun; label: string; on: boolean }[] = [
    { key: "m", icon: Sun, label: t("morning"), on: item.schedule_times.some((x) => x < "12:00") },
    { key: "a", icon: Sunset, label: t("afternoon"), on: item.schedule_times.some((x) => x >= "12:00" && x < "18:00") },
    { key: "n", icon: Moon, label: t("night"), on: item.schedule_times.some((x) => x >= "18:00") },
  ];
  return (
    <TiltCard className="rx-card" intensity={6}>
      <div className="rx-head">
        <div>
          <h3 dir="ltr">{item.medicine_name}</h3>
          <p className="muted" dir="ltr">
            {item.generic_name}
            {item.strength ? ` · ${item.strength}` : ""}
          </p>
        </div>
        <span className="pattern" dir="ltr">
          {item.dosage_pattern}
        </span>
      </div>
      <div className="slots" role="list">
        {slots.map((s) => (
          <div key={s.key} role="listitem" className={`slot ${s.on ? "on" : ""}`} aria-label={`${s.label}: ${s.on ? "✓" : "—"}`}>
            <s.icon size={18} aria-hidden />
            <span>{s.label}</span>
          </div>
        ))}
      </div>
      <div className="rx-meta">
        <span className="chip">
          <CalendarDays size={13} /> {item.duration_days} {t("days")}
        </span>
        <span className="chip">
          <Utensils size={13} /> {mealKey(item.meal_instruction) ? t(mealKey(item.meal_instruction)!) : item.meal_instruction}
        </span>
      </div>
      <p className="rx-simple" dir={lang === "en" ? "ltr" : "rtl"} lang={lang}>
        {item.simple_instruction}
      </p>
      <details className="raw-line">
        <summary>{t("extractedText")}</summary>
        <code dir="ltr">{item.raw_line}</code>
      </details>
    </TiltCard>
  );
}
