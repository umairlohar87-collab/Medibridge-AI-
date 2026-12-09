import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { GitCompareArrows, Plus, X, ShieldCheck, AlertOctagon, AlertTriangle, Info, Search } from "lucide-react";
import { useApp } from "../lib/app-context";
import { api } from "../api/client";
import type { InteractionFinding, InteractionResult, MedicineDetail } from "../api/types";
import { Button, Disclaimer, ErrorPanel, Notice, PageHeader, stagger } from "../components/ui";
import { InteractionGraph } from "../three/Hero3D";
import { errorText } from "../lib/useAsync";

const SEV_ICON = { severe: AlertOctagon, moderate: AlertTriangle, mild: Info };

export function InteractionList({ findings }: { findings: InteractionFinding[] }) {
  const { t, lang } = useApp();
  return (
    <motion.ul className="ix-list" variants={stagger.container} initial="hidden" animate="show">
      {findings.map((f, i) => {
        const Icon = SEV_ICON[f.severity];
        return (
          <motion.li key={i} variants={stagger.item} className={`ix-card sev-${f.severity}`}>
            <div className="ix-head">
              <span className={`sev-badge sev-${f.severity}`}>
                <Icon size={14} aria-hidden /> {t(f.severity)}
              </span>
              <strong dir="ltr">
                {f.medicine_a} <span className="ix-plus">+</span> {f.medicine_b}
              </strong>
            </div>
            <div className="sev-meter" aria-label={`${t("severity")}: ${t(f.severity)}`}>
              {[0, 1, 2].map((n) => (
                <motion.i key={n} className={n <= ["mild", "moderate", "severe"].indexOf(f.severity) ? "on" : ""} initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.2 + n * 0.1 }} />
              ))}
            </div>
            <p className="muted small" dir="ltr">
              {f.generic_a} + {f.generic_b}
            </p>
            <p dir={lang === "en" ? "ltr" : "rtl"} lang={lang}>
              {f.description}
            </p>
          </motion.li>
        );
      })}
    </motion.ul>
  );
}

export default function Interactions() {
  const { t, lang } = useApp();
  const [query, setQuery] = useState("");
  const [suggest, setSuggest] = useState<MedicineDetail[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<InteractionResult | null>(null);
  const [activeIdx, setActiveIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!query.trim()) {
      setSuggest([]);
      return;
    }
    const id = window.setTimeout(() => {
      api
        .searchMedicines(query, lang, 6)
        .then((r) => setSuggest(r.results))
        .catch(() => setSuggest([]));
    }, 220);
    return () => window.clearTimeout(id);
  }, [query, lang]);

  const add = (name: string) => {
    const n = name.trim();
    if (!n || picked.some((p) => p.toLowerCase() === n.toLowerCase())) return;
    setPicked((p) => [...p, n]);
    setQuery("");
    setSuggest([]);
    setActiveIdx(-1);
    setResult(null);
    inputRef.current?.focus();
  };

  const check = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await api.checkInteractions(picked, lang));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const names = useMemo(() => result?.checked_medicines.map((m) => m.brand_name) ?? [], [result]);

  return (
    <div className="page">
      <PageHeader icon={<GitCompareArrows size={26} />} title={t("drugInteractions")} subtitle={t("drugInteractionsSub")} />
      <div className="two-col">
        <section className="glass panel">
          <form
            className="combo"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              add(activeIdx >= 0 && suggest[activeIdx] ? suggest[activeIdx].brand_name : query);
            }}
          >
            <Search size={18} aria-hidden />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIdx(-1);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActiveIdx((i) => Math.min(i + 1, suggest.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActiveIdx((i) => Math.max(i - 1, -1));
                }
              }}
              placeholder={t("searchMedicineHint")}
              aria-label={t("addMedicine")}
              role="combobox"
              aria-expanded={suggest.length > 0}
              aria-controls="ix-suggest"
              aria-activedescendant={activeIdx >= 0 ? `sg-${activeIdx}` : undefined}
              autoComplete="off"
            />
            <Button type="submit" variant="soft" className="btn-sm" icon={<Plus size={16} />} disabled={!query.trim()}>
              {t("add")}
            </Button>
            <AnimatePresence>
              {suggest.length > 0 && (
                <motion.ul id="ix-suggest" role="listbox" className="suggest glass" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {suggest.map((s, i) => (
                    <li key={`${s.id}-${s.brand_name}`} id={`sg-${i}`} role="option" aria-selected={i === activeIdx} className={i === activeIdx ? "active" : ""} onMouseDown={(e) => e.preventDefault()} onClick={() => add(s.brand_name)}>
                      <strong dir="ltr">{s.brand_name}</strong>
                      <span className="muted small" dir="ltr">
                        {s.generic_name}
                      </span>
                    </li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </form>

          <motion.ul className="pill-chips" layout aria-label={t("medicines")}>
            <AnimatePresence>
              {picked.map((p) => (
                <motion.li key={p} layout initial={{ opacity: 0, scale: 0.6, rotate: -8 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.6 }} className="pill-chip">
                  <span className="capsule-icon" aria-hidden />
                  <span dir="ltr">{p}</span>
                  <button className="icon-btn" aria-label={`${t("delete")} ${p}`} onClick={() => setPicked(picked.filter((x) => x !== p))}>
                    <X size={14} />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
          {picked.length < 2 && <p className="muted small">{t("selectAtLeastTwo")}</p>}
          <Button className="btn-block btn-lg" loading={busy} disabled={picked.length < 2} onClick={check} icon={<GitCompareArrows size={18} />}>
            {t("check")}
          </Button>
        </section>

        <div className="result-col">
          {error && <ErrorPanel message={error} />}
          {result && (
            <motion.div className="result" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <div className={`glass panel graph-panel ${result.has_conflicts ? "has-conflicts" : ""}`}>
                <InteractionGraph names={names} findings={result.interactions} />
                <div className={`verdict ${result.has_conflicts ? "warn" : "ok"}`}>
                  {result.has_conflicts ? <AlertTriangle size={20} aria-hidden /> : <ShieldCheck size={20} aria-hidden />}
                  <p lang={lang}>{result.summary}</p>
                </div>
              </div>
              {result.checked_medicines.some((m) => m.generic_name === m.input) && (
                <Notice tone="warn">
                  {result.checked_medicines
                    .filter((m) => m.generic_name === m.input)
                    .map((m) => m.input)
                    .join(", ")}{" "}
                  — {t("notMatched")}
                </Notice>
              )}
              {result.interactions.length > 0 ? <InteractionList findings={result.interactions} /> : <Notice tone="ok">{t("noInteractions")}</Notice>}
            </motion.div>
          )}
        </div>
      </div>
      <Disclaimer compact />
    </div>
  );
}
