import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { Pill, Search, Factory, Hash } from "lucide-react";
import { useApp } from "../lib/app-context";
import { api } from "../api/client";
import type { MedicineDetail } from "../api/types";
import { Disclaimer, ErrorPanel, ListenButton, Modal, PageHeader, Skeleton, TiltCard, stagger } from "../components/ui";
import { useAsync } from "../lib/useAsync";

export default function Medicines() {
  const { t, lang } = useApp();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [debounced, setDebounced] = useState(q);
  const [open, setOpen] = useState<MedicineDetail | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebounced(q);
      setParams(q ? { q } : {}, { replace: true });
    }, 250);
    return () => window.clearTimeout(id);
  }, [q, setParams]);

  const res = useAsync(() => api.searchMedicines(debounced, lang, 50), [debounced, lang]);

  return (
    <div className="page">
      <PageHeader icon={<Pill size={26} />} title={t("medicines")} subtitle={t("exploreCatalog")} />
      <div className="combo glass big-search" role="search">
        <Search size={20} aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("searchMedicineHint")} aria-label={t("searchMedicineHint")} autoFocus />
        {res.data && <span className="muted small">{res.data.count}</span>}
      </div>

      {res.error && <ErrorPanel message={res.error} onRetry={res.reload} />}
      {res.loading && !res.data ? (
        <div className="med-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass panel">
              <Skeleton lines={3} />
            </div>
          ))}
        </div>
      ) : res.data && res.data.results.length === 0 ? (
        <p className="muted center">{t("noResults")}</p>
      ) : (
        <motion.div className="med-grid" variants={stagger.container} initial="hidden" animate="show" key={debounced + lang}>
          {res.data?.results.map((m) => (
            <motion.div key={`${m.id}-${m.brand_name}`} variants={stagger.item}>
              <button className="card-btn" onClick={() => setOpen(m)} aria-label={`${m.brand_name} — ${t("details")}`}>
                <TiltCard className="med-card" intensity={8}>
                  <span className="capsule-3d" aria-hidden>
                    <i />
                    <i />
                  </span>
                  <strong dir="ltr">{m.brand_name}</strong>
                  <span className="muted" dir="ltr">
                    {m.generic_name}
                  </span>
                  <span className="chip">{m.category}</span>
                </TiltCard>
              </button>
            </motion.div>
          ))}
        </motion.div>
      )}

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.brand_name ?? ""}>
        {open && (
          <div className="med-detail">
            <p className="muted" dir="ltr">
              {open.generic_name}
            </p>
            <div className="med-meta">
              <span className="chip" dir="ltr">
                <Factory size={13} /> {open.manufacturer}
              </span>
              <span className="chip" dir="ltr">
                <Hash size={13} /> {open.drap_reg_no}
              </span>
            </div>
            <div className="explain-grid" lang={lang}>
              {(
                [
                  ["usesLabel", open.simplified_explanation.uses],
                  ["dosageLabel", open.simplified_explanation.dosage],
                  ["precautionsLabel", open.simplified_explanation.precautions],
                  ["sideEffectsLabel", open.simplified_explanation.side_effects],
                ] as const
              ).map(([k, v]) => (
                <article key={k} className="explain">
                  <h3>{t(k)}</h3>
                  <p>{v}</p>
                </article>
              ))}
            </div>
            <ListenButton text={`${open.brand_name}. ${open.simplified_explanation.uses} ${open.simplified_explanation.dosage}`} />
          </div>
        )}
      </Modal>
      <Disclaimer compact />
    </div>
  );
}
