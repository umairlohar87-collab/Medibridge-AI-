import { describe, expect, it } from "vitest";
import type { Reminder } from "../api/types";
import { STRINGS, isRtl } from "../i18n/strings";
import { parseRange, rangePosition } from "../pages/Lab";
import { dosesForDay, fmtTime, greetingKey, mealKey, nextDose, reminderEnds, isReminderCurrent } from "./format";

const reminder = (over: Partial<Reminder> = {}): Reminder => ({
  id: "r1",
  medicine_name: "Brufen 400mg",
  dosage_text: "1+0+1",
  schedule_times: ["20:00", "08:00"],
  duration_days: 5,
  is_active: true,
  created_at: "2026-12-01T06:00:00",
  ...over,
});

describe("reminder scheduling", () => {
  it("treats naive backend timestamps as UTC and adds the course length", () => {
    expect(reminderEnds(reminder()).toISOString()).toBe("2026-12-06T06:00:00.000Z");
  });

  it("drops finished or paused courses", () => {
    const during = new Date("2026-12-03T12:00:00Z");
    const after = new Date("2026-12-07T12:00:00Z");
    expect(isReminderCurrent(reminder(), during)).toBe(true);
    expect(isReminderCurrent(reminder(), after)).toBe(false);
    expect(isReminderCurrent(reminder({ is_active: false }), during)).toBe(false);
  });

  it("lists today's doses in time order", () => {
    const day = new Date(2026, 11, 3, 7, 0);
    expect(dosesForDay([reminder()], day).map((d) => d.time)).toEqual(["08:00", "20:00"]);
  });

  it("rolls the next dose over to tomorrow after the last one", () => {
    const late = new Date(2026, 11, 3, 21, 0);
    const next = nextDose([reminder()], late);
    expect(next?.time).toBe("08:00");
    expect(next?.at.getDate()).toBe(4);
  });

  it("returns no next dose once the course has ended", () => {
    expect(nextDose([reminder()], new Date(2026, 11, 20, 9, 0))).toBeNull();
  });
});

describe("formatting", () => {
  it("isolates Latin times as LTR inside RTL languages only", () => {
    expect(fmtTime("08:00", "en")).not.toMatch(/⁦/);
    expect(fmtTime("08:00", "ur").startsWith("⁦")).toBe(true);
    expect(fmtTime("08:00", "ur").endsWith("⁩")).toBe(true);
  });

  it("maps meal tokens and greets by hour", () => {
    expect(mealKey("after meal")).toBe("mealAfter");
    expect(mealKey("whenever")).toBeNull();
    expect(greetingKey(new Date(2026, 0, 1, 9))).toBe("goodMorning");
    expect(greetingKey(new Date(2026, 0, 1, 14))).toBe("goodAfternoon");
    expect(greetingKey(new Date(2026, 0, 1, 20))).toBe("goodEvening");
  });
});

describe("lab reference ranges", () => {
  it("parses decimal and negative ranges", () => {
    expect(parseRange("13.0-17.0 g/dL")).toEqual([13, 17]);
    expect(parseRange("-2 - 2")).toEqual([-2, 2]);
    expect(parseRange("< 200")).toBeNull();
  });

  it("puts the normal band in the middle half of the track and clamps outliers", () => {
    expect(rangePosition(13, 13, 17)).toBeCloseTo(0.25);
    expect(rangePosition(17, 13, 17)).toBeCloseTo(0.75);
    expect(rangePosition(1000, 13, 17)).toBe(0.98);
    expect(rangePosition(-1000, 13, 17)).toBe(0.02);
  });
});

describe("localization", () => {
  it("has a non-empty Urdu and Sindhi string for every English key", () => {
    for (const lang of ["ur", "sd"] as const) {
      const missing = Object.keys(STRINGS.en).filter((k) => !String(STRINGS[lang][k as keyof typeof STRINGS.en] ?? "").trim());
      expect(missing, lang).toEqual([]);
    }
  });

  it("marks Urdu and Sindhi as RTL", () => {
    expect(isRtl("ur") && isRtl("sd") && !isRtl("en")).toBe(true);
  });
});

describe("Sindhi dates", () => {
  it("spells out Sindhi month and weekday names instead of the stub CLDR output", async () => {
    const { fmtDay, fmtWeekday } = await import("./format");
    const d = new Date(2026, 11, 9, 20, 5);
    expect(fmtDay(d, "sd")).toBe("9 ڊسمبر 2026");
    expect(fmtWeekday(d, "sd")).toBe("اربع");
    expect(fmtDay(d, "sd", true)).toContain("،");
  });
});
