import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, BellRing, Plus, Trash2, Pause, Play } from "lucide-react";
import { useApp } from "../lib/app-context";
import { api } from "../api/client";
import type { Reminder } from "../api/types";
import { Button, ErrorPanel, Modal, Notice, PageHeader, Skeleton, stagger } from "../components/ui";
import { ReminderForm } from "../components/ReminderForm";
import { useAsync, errorText } from "../lib/useAsync";
import { dosesForDay, fmtDay, fmtTime, fmtWeekday, isReminderCurrent, reminderEnds } from "../lib/format";


/** Fire browser notifications for doses due while this tab is open. */
function useDoseNotifications(reminders: Reminder[]) {
  useEffect(() => {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const fired = new Set<string>();
    const tick = () => {
      const now = new Date();
      for (const d of dosesForDay(reminders, now)) {
        const key = `${d.reminder.id}-${d.time}-${now.toDateString()}`;
        const diff = now.getTime() - d.at.getTime();
        if (diff >= 0 && diff < 60000 && !fired.has(key)) {
          fired.add(key);
          new Notification(`💊 ${d.reminder.medicine_name}`, { body: d.reminder.dosage_text, tag: key });
        }
      }
    };
    tick();
    const id = window.setInterval(tick, 20000);
    return () => window.clearInterval(id);
  }, [reminders]);
}

export default function Reminders() {
  const { t, lang, toast } = useApp();
  const list = useAsync(() => api.reminders(lang), [lang]);
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(() => new Date());
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("Notification" in window ? Notification.permission : "unsupported");
  const reminders = list.data ?? [];
  useDoseNotifications(reminders);

  const week = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, []);

  const doses = dosesForDay(reminders, day);
  const now = new Date();
  const isToday = day.toDateString() === now.toDateString();

  const toggle = async (r: Reminder) => {
    try {
      const u = await api.updateReminder(lang, r.id, { is_active: !r.is_active });
      list.setData(reminders.map((x) => (x.id === r.id ? u : x)));
    } catch (e) {
      toast(errorText(e), "error");
    }
  };
  const remove = async (r: Reminder) => {
    try {
      await api.deleteReminder(lang, r.id);
      list.setData(reminders.filter((x) => x.id !== r.id));
    } catch (e) {
      toast(errorText(e), "error");
    }
  };

  return (
    <div className="page">
      <PageHeader
        icon={<Bell size={26} />}
        title={t("reminders")}
        subtitle={t("remindersSub")}
        actions={
          <Button icon={<Plus size={18} />} onClick={() => setOpen(true)}>
            {t("add")}
          </Button>
        }
      />

      <div className="glass panel">
        <div className="week-strip" role="tablist" aria-label={t("schedule")}>
          {week.map((d) => {
            const selected = d.toDateString() === day.toDateString();
            const count = dosesForDay(reminders, d).length;
            return (
              <button key={d.toISOString()} role="tab" aria-selected={selected} className={`day ${selected ? "active" : ""}`} onClick={() => setDay(d)}>
                {selected && <motion.span layoutId="day-pill" className="day-pill" />}
                <span className="dow">{fmtWeekday(d, lang)}</span>
                <span className="dnum">{d.getDate()}</span>
                <span className="dots" aria-label={`${count}`}>
                  {Array.from({ length: Math.min(count, 4) }).map((_, i) => (
                    <i key={i} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>

        {list.loading ? (
          <Skeleton lines={4} height={40} />
        ) : list.error ? (
          <ErrorPanel message={list.error} onRetry={list.reload} />
        ) : doses.length === 0 ? (
          <p className="muted center pad">{t("noReminders")}</p>
        ) : (
          <motion.ol className="dose-timeline" variants={stagger.container} initial="hidden" animate="show" key={day.toDateString()}>
            {doses.map((d, i) => {
              const past = isToday && d.at < now;
              return (
                <motion.li key={i} variants={stagger.item} className={past ? "past" : ""}>
                  <time>{fmtTime(d.time, lang)}</time>
                  <span className="node" aria-hidden />
                  <div className="dose-card glass">
                    <strong dir="auto">{d.reminder.medicine_name}</strong>
                    <span className="muted" dir="auto">
                      {d.reminder.dosage_text}
                    </span>
                  </div>
                </motion.li>
              );
            })}
          </motion.ol>
        )}
      </div>

      <div className="glass panel">
        <div className="panel-head">
          <h2 className="section-title">{t("activeReminders")}</h2>
          {perm !== "unsupported" &&
            (perm === "granted" ? (
              <span className="chip chip-ok">
                <BellRing size={13} /> {t("notificationsOn")}
              </span>
            ) : (
              <Button variant="soft" className="btn-sm" icon={<BellRing size={16} />} onClick={() => Notification.requestPermission().then(setPerm)}>
                {t("enableNotifications")}
              </Button>
            ))}
        </div>
        <Notice tone="info">{t("notificationsNote")}</Notice>
        <ul className="rem-list">
          <AnimatePresence>
            {reminders.map((r) => (
              <motion.li key={r.id} layout initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40, height: 0 }} className={`rem ${isReminderCurrent(r) ? "" : "inactive"}`}>
                <div className="rem-main">
                  <strong dir="auto">{r.medicine_name}</strong>
                  <span className="muted small" dir="auto">
                    {r.dosage_text} · {r.schedule_times.map((x) => fmtTime(x, lang)).join(" · ")} · {r.duration_days} {t("days")} → {fmtDay(reminderEnds(r), lang)}
                  </span>
                </div>
                <button className={`switch ${r.is_active ? "on" : ""}`} role="switch" aria-checked={r.is_active} aria-label={`${r.medicine_name}: ${r.is_active ? t("active") : t("paused")}`} onClick={() => toggle(r)}>
                  <motion.span layout className="knob">
                    {r.is_active ? <Play size={10} /> : <Pause size={10} />}
                  </motion.span>
                </button>
                <button className="icon-btn danger" aria-label={`${t("delete")} ${r.medicine_name}`} onClick={() => remove(r)}>
                  <Trash2 size={16} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t("setReminder")}>
        <ReminderForm
          onCreated={(r) => {
            list.setData([r, ...reminders]);
            setOpen(false);
          }}
        />
      </Modal>
    </div>
  );
}
