import type { HealthRecord, Lang, Reminder } from "../api/types";
import type { StringKey } from "../i18n/strings";

const LOCALE: Record<Lang, string> = { en: "en-PK", ur: "ur-PK", sd: "sd-PK" };

// Browsers ship only stub CLDR data for Sindhi ("M12 9, Wed"), so Sindhi dates are spelled out here.
const SD_MONTHS = ["جنوري", "فيبروري", "مارچ", "اپريل", "مئي", "جون", "جولاءِ", "آگسٽ", "سيپٽمبر", "آڪٽوبر", "نومبر", "ڊسمبر"];
const SD_WEEKDAYS = ["آچر", "سومر", "اڱارو", "اربع", "خميس", "جمعو", "ڇنڇر"];
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Calendar date (and optionally time) of a Date in the UI language. */
export function fmtDay(d: Date, lang: Lang, withTime = false): string {
  if (lang === "sd") {
    const day = `${d.getDate()} ${SD_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    return withTime ? `${day}، ${fmtTime(hhmm(d), lang)}` : day;
  }
  try {
    return d.toLocaleString(LOCALE[lang], withTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" });
  } catch {
    return d.toLocaleString("en-PK");
  }
}

/** Short weekday name ("Wed", "بدھ", "اربع"). */
export function fmtWeekday(d: Date, lang: Lang): string {
  return lang === "sd" ? SD_WEEKDAYS[d.getDay()] : d.toLocaleDateString(LOCALE[lang], { weekday: "short" });
}

export function fmtDate(iso: string, lang: Lang, withTime = true): string {
  // Backend timestamps are naive UTC.
  const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`);
  return fmtDay(d, lang, withTime);
}

export function fmtTime(hhmm: string, lang: Lang): string {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  try {
    const s = d.toLocaleTimeString(LOCALE[lang], { hour: "numeric", minute: "2-digit" });
    // Latin "8:00 AM" inside RTL text otherwise renders as "AM 8:00": isolate it as LTR.
    return lang === "en" ? s : `⁦${s}⁩`;
  } catch {
    return hhmm;
  }
}

/** End of a reminder course: created_at + duration_days. */
export function reminderEnds(r: Reminder): Date {
  const start = new Date(/[zZ]$/.test(r.created_at) ? r.created_at : `${r.created_at}Z`);
  return new Date(start.getTime() + r.duration_days * 86400000);
}

export function isReminderCurrent(r: Reminder, now = new Date()): boolean {
  return r.is_active && reminderEnds(r) > now;
}

export interface Dose {
  reminder: Reminder;
  time: string;
  at: Date;
}

/** Today's doses from active, in-course reminders, sorted by time. */
export function dosesForDay(reminders: Reminder[], day = new Date()): Dose[] {
  const out: Dose[] = [];
  for (const r of reminders) {
    if (!isReminderCurrent(r, day)) continue;
    for (const time of r.schedule_times) {
      const [h, m] = time.split(":").map(Number);
      const at = new Date(day);
      at.setHours(h, m, 0, 0);
      out.push({ reminder: r, time, at });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

export function nextDose(reminders: Reminder[], now = new Date()): Dose | null {
  const today = dosesForDay(reminders, now).find((d) => d.at > now);
  if (today) return today;
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  return dosesForDay(reminders, tomorrow)[0] ?? null;
}

/** Human title for a stored health record. */
export function recordTitle(r: HealthRecord): string {
  const s = r.simplified_output as Record<string, unknown>;
  if (r.record_type === "scan") {
    const med = s.medicine as { brand_name?: string } | undefined;
    return med?.brand_name ?? "Medicine scan";
  }
  if (r.record_type === "prescription") {
    const items = (s.items as { medicine_name: string }[] | undefined) ?? [];
    return items.length ? items.map((i) => i.medicine_name).join(", ") : "Prescription";
  }
  const bms = (s.biomarkers as { test_name: string }[] | undefined) ?? [];
  return bms.length ? bms.map((b) => b.test_name.split(" (")[0]).slice(0, 3).join(", ") : "Lab report";
}

export function greetingKey(now = new Date()): "goodMorning" | "goodAfternoon" | "goodEvening" {
  const h = now.getHours();
  return h < 12 ? "goodMorning" : h < 17 ? "goodAfternoon" : "goodEvening";
}


/** Localized label for the backend's meal_instruction token. */
export function mealKey(meal: string): StringKey | null {
  return ({ "after meal": "mealAfter", "before meal": "mealBefore", "with meal": "mealWith", "only when symptoms occur": "mealSos" } as const)[meal] ?? null;
}

/** Friendly name for the OCR engine that produced the text. */
export function engineLabel(engine: string, t: (k: StringKey) => string): string {
  switch (engine) {
    case "mlkit_or_manual":
      return t("engineTyped");
    case "mock_fallback":
      return t("engineDemo");
    case "unavailable":
      return t("engineNone");
    case "tesseract":
      return "Tesseract OCR";
    case "easyocr":
      return "EasyOCR";
    case "text_upload":
      return "Text file";
    default:
      return engine;
  }
}
