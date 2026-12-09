import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Siren, Phone, UserPlus, Trash2, Ambulance, HeartPulse, Users } from "lucide-react";
import { useApp } from "../lib/app-context";
import { api } from "../api/client";
import type { Hotline } from "../api/types";
import { Button, ErrorPanel, Modal, PageHeader, Skeleton, TiltCard, stagger } from "../components/ui";
import { useAsync, errorText } from "../lib/useAsync";

// Used only if the backend cannot be reached: these public numbers must always be callable.
const OFFLINE_HOTLINES: Hotline[] = [
  { id: "rescue_1122", name: "Rescue 1122", phone: "1122", category: "Ambulance & Fire" },
  { id: "edhi_115", name: "Edhi Ambulance", phone: "115", category: "Ambulance" },
  { id: "chhipa_1020", name: "Chhipa Ambulance", phone: "1020", category: "Ambulance" },
  { id: "health_helpline_1166", name: "Sehat Tahaffuz Helpline", phone: "1166", category: "National Health Helpline" },
];

const TONE: Record<string, string> = { rescue_1122: "red", edhi_115: "green", chhipa_1020: "amber", health_helpline_1166: "blue" };

export default function Emergency() {
  const { t, lang, toast } = useApp();
  const hub = useAsync(() => api.emergency(lang), [lang]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", relation: "", phone_number: "" });
  const [busy, setBusy] = useState(false);
  const hotlines = hub.data?.hotlines ?? (hub.error ? OFFLINE_HOTLINES : []);
  const contacts = hub.data?.personal_contacts ?? [];

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const c = await api.addContact(lang, form);
      hub.setData({ hotlines, personal_contacts: [c, ...contacts] });
      setForm({ name: "", relation: "", phone_number: "" });
      setOpen(false);
    } catch (err) {
      toast(errorText(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await api.deleteContact(lang, id);
      hub.setData({ hotlines, personal_contacts: contacts.filter((c) => c.id !== id) });
    } catch (err) {
      toast(errorText(err), "error");
    }
  };

  return (
    <div className="page">
      <PageHeader icon={<Siren size={26} />} title={t("emergencyHub")} subtitle={t("emergencyNote")} />

      <a href="tel:1122" className="sos glass" aria-label={`${t("callNow")} Rescue 1122`}>
        <span className="sos-ring" aria-hidden />
        <span className="sos-ring r2" aria-hidden />
        <span className="sos-core">
          <Phone size={30} aria-hidden />
          <strong>1122</strong>
        </span>
        <span className="sos-text">
          <strong>Rescue 1122</strong>
          <span>{t("callNow")}</span>
        </span>
      </a>

      {hub.error && <ErrorPanel message={hub.error} onRetry={hub.reload} />}

      {hub.loading ? (
        <Skeleton lines={4} height={60} />
      ) : (
        <motion.div className="hotline-grid" variants={stagger.container} initial="hidden" animate="show">
          {hotlines.map((h) => (
            <motion.div key={h.id} variants={stagger.item}>
              <TiltCard className={`hotline tone-${TONE[h.id] ?? "blue"}`}>
                <span className="hl-icon">{h.id.includes("1166") ? <HeartPulse size={22} /> : <Ambulance size={22} />}</span>
                <strong className="hl-num" dir="ltr">
                  {h.phone}
                </strong>
                <span className="hl-name">{h.name}</span>
                <span className="muted small">{h.category}</span>
                <a className="btn btn-primary btn-sm" href={`tel:${h.phone}`}>
                  <Phone size={15} aria-hidden /> <span>{t("callNow")}</span>
                </a>
              </TiltCard>
            </motion.div>
          ))}
        </motion.div>
      )}

      <div className="glass panel">
        <div className="panel-head">
          <h2 className="section-title">
            <Users size={18} aria-hidden /> {t("personalContacts")}
          </h2>
          <Button variant="soft" className="btn-sm" icon={<UserPlus size={16} />} onClick={() => setOpen(true)}>
            {t("add")}
          </Button>
        </div>
        <ul className="contact-list">
          <AnimatePresence>
            {contacts.map((c) => (
              <motion.li key={c.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }}>
                <span className="avatar" aria-hidden>
                  {c.name.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <strong dir="auto">{c.name}</strong>
                  <span className="muted small" dir="auto">
                    {c.relation} · <span dir="ltr">{c.phone_number}</span>
                  </span>
                </div>
                <a className="icon-btn" href={`tel:${c.phone_number.replace(/[^+\d]/g, "")}`} aria-label={`${t("callNow")} ${c.name}`}>
                  <Phone size={16} />
                </a>
                <button className="icon-btn danger" onClick={() => remove(c.id)} aria-label={`${t("delete")} ${c.name}`}>
                  <Trash2 size={16} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t("personalContacts")}>
        <form className="form" onSubmit={save}>
          <label>
            <span>{t("contactName")}</span>
            <input required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label>
            <span>{t("relation")}</span>
            <input required maxLength={60} value={form.relation} onChange={(e) => setForm({ ...form, relation: e.target.value })} />
          </label>
          <label>
            <span>{t("phone")}</span>
            <input required type="tel" minLength={3} maxLength={30} dir="ltr" value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} />
          </label>
          <Button type="submit" loading={busy}>
            {t("save")}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
