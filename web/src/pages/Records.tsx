import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FolderHeart, ScanLine, FileText, FlaskConical, Trash2, Lock, ChevronDown, ShieldAlert } from "lucide-react";
import { useApp } from "../lib/app-context";
import { api } from "../api/client";
import type { HealthRecord } from "../api/types";
import { Button, ErrorPanel, Modal, PageHeader, Skeleton } from "../components/ui";
import { useAsync, errorText } from "../lib/useAsync";
import { fmtDate, recordTitle } from "../lib/format";

const ICON = { scan: ScanLine, prescription: FileText, lab: FlaskConical };

/** Shared "Delete My Data" flow (DELETE /auth/me/data) with typed confirmation. */
export function DeleteMyData({ onDone }: { onDone?: () => void }) {
  const { t, lang, toast } = useApp();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      const r = await api.deleteMyData(lang);
      toast(`${t("dataDeleted")} (${r.deleted_records} records, ${r.deleted_images} images, ${r.deleted_reminders} reminders, ${r.deleted_contacts} contacts)`, "success");
      setOpen(false);
      setConfirm("");
      onDone?.();
    } catch (e) {
      toast(errorText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button variant="danger" icon={<Trash2 size={18} />} onClick={() => setOpen(true)}>
        {t("deleteMyData")}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t("deleteMyData")}>
        <div className="danger-confirm">
          <ShieldAlert size={36} aria-hidden />
          <p>{t("deleteMyDataConfirm")}</p>
          <label className="field">
            <span>{t("typeDeleteToConfirm")}</span>
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} dir="ltr" autoComplete="off" />
          </label>
          <Button variant="danger" className="btn-block" loading={busy} disabled={confirm !== "DELETE"} onClick={go}>
            {t("deleteMyData")}
          </Button>
        </div>
      </Modal>
    </>
  );
}

export default function Records() {
  const { t, lang, toast } = useApp();
  const list = useAsync(() => api.records(lang), [lang]);
  const [filter, setFilter] = useState<"all" | HealthRecord["record_type"]>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const records = (list.data ?? []).filter((r) => filter === "all" || r.record_type === filter);

  const remove = async (id: string) => {
    try {
      await api.deleteRecord(lang, id);
      list.setData((list.data ?? []).filter((r) => r.id !== id));
    } catch (e) {
      toast(errorText(e), "error");
    }
  };

  return (
    <div className="page">
      <PageHeader icon={<FolderHeart size={26} />} title={t("healthRecords")} subtitle={t("healthRecordsSub")} actions={<DeleteMyData onDone={list.reload} />} />

      <div className="seg wide" role="tablist">
        {(
          [
            ["all", t("allRecords")],
            ["scan", t("scans")],
            ["prescription", t("prescriptions")],
            ["lab", t("labs")],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={filter === k} className={filter === k ? "active" : ""} onClick={() => setFilter(k)}>
            {label}
            <span className="count">{k === "all" ? list.data?.length ?? 0 : list.data?.filter((r) => r.record_type === k).length ?? 0}</span>
          </button>
        ))}
      </div>

      {list.error && <ErrorPanel message={list.error} onRetry={list.reload} />}
      {list.loading ? (
        <div className="glass panel">
          <Skeleton lines={5} height={36} />
        </div>
      ) : records.length === 0 ? (
        <div className="empty-state glass">
          <Lock size={32} aria-hidden />
          <p className="muted">{t("noRecords")}</p>
        </div>
      ) : (
        <ol className="record-timeline">
          <AnimatePresence>
            {records.map((r, i) => {
              const Icon = ICON[r.record_type];
              const expanded = openId === r.id;
              return (
                <motion.li key={r.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }} exit={{ opacity: 0, x: 60 }}>
                  <span className={`rec-node rec-${r.record_type}`}>
                    <Icon size={16} aria-hidden />
                  </span>
                  <div className="glass rec-card">
                    <button className="rec-head" aria-expanded={expanded} onClick={() => setOpenId(expanded ? null : r.id)}>
                      <div>
                        <strong dir="auto">{recordTitle(r)}</strong>
                        <span className="muted small">
                          {fmtDate(r.created_at, lang)} · <Lock size={11} aria-hidden /> {t("encrypted")}
                        </span>
                      </div>
                      <ChevronDown size={18} className={`chev ${expanded ? "up" : ""}`} aria-hidden />
                    </button>
                    <AnimatePresence initial={false}>
                      {expanded && (
                        <motion.div className="rec-body" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                          <RecordDetail r={r} />
                          <Button variant="ghost" className="btn-sm danger-text" icon={<Trash2 size={15} />} onClick={() => remove(r.id)}>
                            {t("delete")}
                          </Button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}
    </div>
  );
}

function RecordDetail({ r }: { r: HealthRecord }) {
  const s = r.simplified_output as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (r.record_type === "scan") {
    return (
      <div className="rec-detail" dir="auto">
        <p>
          <strong dir="ltr">{s.medicine?.brand_name}</strong> — <span dir="ltr">{s.medicine?.generic_name}</span>
        </p>
        <p>{s.simplified_explanation?.uses}</p>
      </div>
    );
  }
  if (r.record_type === "prescription") {
    return (
      <ul className="rec-detail">
        {(s.items ?? []).map((it: any, i: number) => ( // eslint-disable-line @typescript-eslint/no-explicit-any
          <li key={i} dir="auto">
            {it.simple_instruction}
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="rec-detail" dir="auto">
      <p>{s.summary}</p>
      <ul>
        {(s.biomarkers ?? []).map((b: any, i: number) => ( // eslint-disable-line @typescript-eslint/no-explicit-any
          <li key={i}>
            <span dir="ltr">
              {b.test_name}: {b.value} {b.unit}
            </span>{" "}
            <span className={`status-pill st-${b.status}`}>{b.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

