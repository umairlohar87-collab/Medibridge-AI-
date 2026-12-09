import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Bell, FolderHeart, Pill, Search, Sparkles, Clock, FileText, FlaskConical, ScanLine } from "lucide-react";
import { useApp } from "../lib/app-context";
import { useAsync } from "../lib/useAsync";
import { api } from "../api/client";
import { Hero3D } from "../three/Hero3D";
import { CountUp, Disclaimer, ErrorPanel, Skeleton, TiltCard, stagger } from "../components/ui";
import { NAV } from "../components/Layout";
import { dosesForDay, fmtDate, fmtTime, greetingKey, nextDose, recordTitle } from "../lib/format";
import type { StringKey } from "../i18n/strings";

const ACTIONS: { to: string; title: StringKey; sub: StringKey }[] = [
  { to: "/scan", title: "scanMedicine", sub: "scanMedicineSub" },
  { to: "/prescription", title: "readPrescription", sub: "readPrescriptionSub" },
  { to: "/lab", title: "labReport", sub: "labReportSub" },
  { to: "/interactions", title: "drugInteractions", sub: "drugInteractionsSub" },
  { to: "/reminders", title: "reminders", sub: "remindersSub" },
  { to: "/records", title: "healthRecords", sub: "healthRecordsSub" },
  { to: "/nearby", title: "nearbyCare", sub: "nearbyCareSub" },
  { to: "/emergency", title: "emergencyHub", sub: "emergencyHubSub" },
];

const RECORD_ICON = { scan: ScanLine, prescription: FileText, lab: FlaskConical };

export default function Dashboard() {
  const { t, lang } = useApp();
  const navigate = useNavigate();
  const [q, setQ] = useState("");

  const stats = useAsync(async () => {
    const [reminders, records, catalog] = await Promise.all([api.reminders(lang), api.records(lang), api.searchMedicines("", lang, 50)]);
    return { reminders, records, catalog: catalog.count };
  }, [lang]);

  const reminders = stats.data?.reminders ?? [];
  const doses = dosesForDay(reminders);
  const nd = nextDose(reminders);

  return (
    <div className="page dashboard">
      <section className="hero glass">
        <div className="hero-copy">
          <motion.p className="eyebrow" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Sparkles size={14} aria-hidden /> {t(greetingKey())}
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
            <span className="gradient-text">{t("heroTitle")}</span>
          </motion.h1>
          <motion.p className="hero-body" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
            {t("heroBody")}
          </motion.p>
          <motion.form
            className="hero-search"
            role="search"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.18 }}
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/medicines?q=${encodeURIComponent(q)}`);
            }}
          >
            <Search size={18} aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchMedicineHint")} aria-label={t("searchMedicineHint")} />
            <button type="submit" className="btn btn-primary btn-sm" aria-label={t("check")}>
              <ArrowRight size={16} className="flip-rtl" />
            </button>
          </motion.form>
          <motion.div className="hero-cta" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }}>
            <Link to="/scan" className="btn btn-primary btn-lg">
              <ScanLine size={20} aria-hidden />
              <span>{t("startScan")}</span>
            </Link>
            <Link to="/prescription" className="btn btn-ghost btn-lg">
              <FileText size={20} aria-hidden />
              <span>{t("readPrescription")}</span>
            </Link>
          </motion.div>
        </div>
        <div className="hero-visual">
          <Hero3D />
          <span className="hero-hint">{t("aiCore")}</span>
        </div>
      </section>

      {stats.error && <ErrorPanel message={stats.error.includes("reach") ? t("serverOffline") : stats.error} onRetry={stats.reload} />}

      <motion.section className="stat-grid" variants={stagger.container} initial="hidden" animate="show" aria-label="Summary">
        {[
          { icon: Bell, label: t("activeReminders"), value: reminders.filter((r) => r.is_active).length, to: "/reminders", tone: "cyan" },
          { icon: Clock, label: t("dosesToday"), value: doses.length, to: "/reminders", tone: "violet" },
          { icon: FolderHeart, label: t("savedRecords"), value: stats.data?.records.length ?? 0, to: "/records", tone: "pink" },
          { icon: Pill, label: t("catalog"), value: stats.data?.catalog ?? 0, to: "/medicines", tone: "green" },
        ].map((s) => (
          <motion.div key={s.label} variants={stagger.item}>
            <Link to={s.to} className={`stat-card glass tone-${s.tone}`}>
              <s.icon size={20} aria-hidden />
              <div>
                <div className="stat-value">{stats.loading ? <span className="skeleton inline" /> : <CountUp value={s.value} />}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            </Link>
          </motion.div>
        ))}
      </motion.section>

      <div className="dash-cols">
        <section aria-labelledby="qa-title">
          <h2 id="qa-title" className="section-title">
            {t("quickActions")}
          </h2>
          <motion.div className="action-grid" variants={stagger.container} initial="hidden" animate="show">
            {ACTIONS.map((a) => {
              const nav = NAV.find((n) => n.to === a.to)!;
              const Icon = nav.icon;
              return (
                <motion.div key={a.to} variants={stagger.item}>
                  <Link to={a.to} className="action-link" aria-label={`${t(a.title)} — ${t(a.sub)}`}>
                    <TiltCard className="action-card" intensity={9}>
                      <span className="action-icon" style={{ ["--accent" as string]: nav.color }}>
                        <Icon size={24} aria-hidden />
                      </span>
                      <strong>{t(a.title)}</strong>
                      <span className="muted">{t(a.sub)}</span>
                      <ArrowRight className="action-arrow flip-rtl" size={18} aria-hidden />
                    </TiltCard>
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>
        </section>

        <aside className="dash-side">
          <div className="glass panel next-dose">
            <h2 className="section-title">{t("nextDose")}</h2>
            {stats.loading ? (
              <Skeleton lines={2} />
            ) : nd ? (
              <div className="nd-body">
                <div className="nd-time">{fmtTime(nd.time, lang)}</div>
                <div>
                  <strong>{nd.reminder.medicine_name}</strong>
                  <p className="muted">{nd.reminder.dosage_text}</p>
                </div>
              </div>
            ) : (
              <p className="muted">{t("noReminders")}</p>
            )}
            {doses.length > 0 && (
              <ol className="mini-timeline" aria-label={t("today")}>
                {doses.slice(0, 6).map((d, i) => (
                  <li key={i} className={d.at < new Date() ? "past" : ""}>
                    <span>{fmtTime(d.time, lang)}</span>
                    <span>{d.reminder.medicine_name}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="glass panel">
            <div className="panel-head">
              <h2 className="section-title">{t("recentActivity")}</h2>
              <Link to="/records" className="link">
                {t("viewAll")}
              </Link>
            </div>
            {stats.loading ? (
              <Skeleton lines={3} />
            ) : stats.data && stats.data.records.length > 0 ? (
              <ul className="recent-list">
                {stats.data.records.slice(0, 4).map((r) => {
                  const Icon = RECORD_ICON[r.record_type];
                  return (
                    <li key={r.id}>
                      <span className={`rec-dot rec-${r.record_type}`}>
                        <Icon size={15} aria-hidden />
                      </span>
                      <div>
                        <strong>{recordTitle(r)}</strong>
                        <span className="muted">{fmtDate(r.created_at, lang)}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="muted">{t("noRecords")}</p>
            )}
          </div>
        </aside>
      </div>

      <Disclaimer />
    </div>
  );
}
