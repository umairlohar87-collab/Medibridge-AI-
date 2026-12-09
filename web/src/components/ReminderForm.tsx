import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useApp } from "../lib/app-context";
import { api } from "../api/client";
import { Button } from "./ui";
import type { Reminder } from "../api/types";

/** Create-reminder form posting to POST /reminders. */
export function ReminderForm({
  initial,
  onCreated,
}: {
  initial?: { medicine_name?: string; dosage_text?: string; schedule_times?: string[]; duration_days?: number };
  onCreated: (r: Reminder) => void;
}) {
  const { t, lang, toast } = useApp();
  const [name, setName] = useState(initial?.medicine_name ?? "");
  const [dosage, setDosage] = useState(initial?.dosage_text ?? "1 tablet");
  const [times, setTimes] = useState<string[]>(initial?.schedule_times ?? ["08:00", "20:00"]);
  const [days, setDays] = useState(initial?.duration_days ?? 5);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.createReminder(lang, {
        medicine_name: name.trim(),
        dosage_text: dosage.trim(),
        schedule_times: times.filter(Boolean),
        duration_days: days,
      });
      toast(`${t("remindersAdded")}: ${r.medicine_name}`, "success");
      onCreated(r);
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <label>
        <span>{t("medicineName")}</span>
        <input required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        <span>{t("dosage")}</span>
        <input required maxLength={150} value={dosage} onChange={(e) => setDosage(e.target.value)} />
      </label>
      <fieldset>
        <legend>{t("times")}</legend>
        <div className="time-chips">
          {times.map((tm, i) => (
            <span key={i} className="time-chip">
              <input type="time" required value={tm} aria-label={`${t("times")} ${i + 1}`} onChange={(e) => setTimes(times.map((x, j) => (j === i ? e.target.value : x)))} />
              {times.length > 1 && (
                <button type="button" className="icon-btn" aria-label={t("delete")} onClick={() => setTimes(times.filter((_, j) => j !== i))}>
                  <X size={14} />
                </button>
              )}
            </span>
          ))}
          {times.length < 8 && (
            <button type="button" className="chip-add" onClick={() => setTimes([...times, "14:00"])}>
              <Plus size={14} /> {t("add")}
            </button>
          )}
        </div>
      </fieldset>
      <label>
        <span>{t("durationDays")}</span>
        <input type="number" min={1} max={365} required value={days} onChange={(e) => setDays(Number(e.target.value))} />
      </label>
      <Button type="submit" loading={busy}>
        {t("setReminder")}
      </Button>
    </form>
  );
}
