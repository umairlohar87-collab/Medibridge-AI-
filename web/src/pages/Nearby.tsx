import { useState } from "react";
import { motion } from "framer-motion";
import { MapPin, LocateFixed, Phone, Navigation, Hospital, Stethoscope, Pill, Radar } from "lucide-react";
import { useApp } from "../lib/app-context";
import { api } from "../api/client";
import type { Provider } from "../api/types";
import { Button, ErrorPanel, Notice, PageHeader, Skeleton, stagger } from "../components/ui";
import { useAsync } from "../lib/useAsync";

const KARACHI = { lat: 24.8607, lng: 67.0011 };
const TYPE_ICON: Record<string, typeof Hospital> = { hospital: Hospital, pharmacy: Pill, doctor: Stethoscope, doctors: Stethoscope, clinic: Stethoscope };

/** Radar plot of providers placed by their real bearing/distance from the user. */
function RadarPlot({ center, items, active, onPick }: { center: { lat: number; lng: number }; items: Provider[]; active: number; onPick: (i: number) => void }) {
  const { t } = useApp();
  // Scale to the local results (within 50 km) so one far-away city doesn't squash them into the centre;
  // anything beyond the scale is pinned to the rim on its true bearing.
  const local = items.filter((p) => p.distance_km <= 50);
  const scaleKm = Math.max(1, ...(local.length ? local : items).map((p) => p.distance_km));
  const farCount = items.length - (local.length ? local.length : items.length);
  return (
    <div className="radar" dir="ltr">
      <svg viewBox="-110 -110 220 220" role="img" aria-label="Relative positions of nearby providers">
        {[1, 0.66, 0.33].map((r) => (
          <circle key={r} r={100 * r} className="radar-ring" />
        ))}
        <line x1="-100" y1="0" x2="100" y2="0" className="radar-axis" />
        <line x1="0" y1="-100" x2="0" y2="100" className="radar-axis" />
        <g className="radar-sweep">
          <path d="M0 0 L0 -100 A100 100 0 0 1 70.7 -70.7 Z" />
        </g>
        {items.map((p, i) => {
          // Equirectangular offset gives the bearing; the radius comes from the backend's haversine distance.
          const dx = (p.lng - center.lng) * Math.cos((center.lat * Math.PI) / 180);
          const dy = p.lat - center.lat;
          const len = Math.hypot(dx, dy) || 1;
          const far = p.distance_km > scaleKm;
          const r = far ? 100 : (p.distance_km / scaleKm) * 92;
          const x = (dx / len) * r;
          const y = -(dy / len) * r;
          return (
            <g key={i} className={`radar-pt ${i === active ? "active" : ""} ${far ? "far" : ""} t-${p.type}`} transform={`translate(${x} ${y})`} onClick={() => onPick(i)}>
              <circle r={i === active ? 7 : 5} />
              {i === active && <circle r={13} className="radar-halo" />}
            </g>
          );
        })}
        <circle r="5" className="radar-me" />
      </svg>
      <span className="radar-scale muted small">
        {scaleKm.toFixed(1)} {t("km")}
        {farCount > 0 && ` · +${farCount} ${t("fartherAway")}`}
      </span>
    </div>
  );
}

export default function Nearby() {
  const { t, lang } = useApp();
  const [type, setType] = useState<"all" | "hospital" | "pharmacy" | "doctor">("all");
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  const center = pos ?? KARACHI;
  const res = useAsync(() => api.nearby({ ...center, type, live: !!pos, radius_m: 8000 }), [center.lat, center.lng, type]);

  const locate = () => {
    if (!navigator.geolocation) {
      setGeoError("Geolocation is not supported by this browser.");
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPos({ lat: Number(p.coords.latitude.toFixed(5)), lng: Number(p.coords.longitude.toFixed(5)) });
        setLocating(false);
      },
      (err) => {
        setGeoError(err.message || "Location permission denied.");
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  const items = res.data?.results ?? [];
  const live = res.data?.source === "openstreetmap_overpass";

  return (
    <div className="page">
      <PageHeader
        icon={<MapPin size={26} />}
        title={t("nearbyCare")}
        subtitle={t("nearbyCareSub")}
        actions={
          <Button variant="soft" loading={locating} icon={<LocateFixed size={18} />} onClick={locate}>
            {locating ? t("locating") : t("useMyLocation")}
          </Button>
        }
      />

      {!pos && <Notice tone="info">{t("defaultLocation")}</Notice>}
      {geoError && <Notice tone="warn">{geoError}</Notice>}
      {res.data && (
        <Notice tone={live ? "ok" : "warn"} title={live ? t("liveMap") : t("curatedDirectory")}>
          {!live && res.data.live_requested ? t("liveUnavailable") : null}
        </Notice>
      )}

      <div className="seg wide" role="tablist">
        {(["all", "hospital", "pharmacy", "doctor"] as const).map((k) => (
          <button key={k} role="tab" aria-selected={type === k} className={type === k ? "active" : ""} onClick={() => setType(k)}>
            {t(k)}
          </button>
        ))}
      </div>

      {res.error && <ErrorPanel message={res.error} onRetry={res.reload} />}

      <div className="two-col nearby">
        <div className="glass panel radar-panel">
          <h2 className="section-title">
            <Radar size={18} aria-hidden /> {items.length}
          </h2>
          {res.loading ? <div className="orb-skeleton small" /> : <RadarPlot center={res.data?.center ?? center} items={items.slice(0, 12)} active={active} onPick={setActive} />}
        </div>
        <div>
          {res.loading ? (
            <Skeleton lines={5} height={56} />
          ) : (
            <motion.ul className="provider-list" variants={stagger.container} initial="hidden" animate="show" key={type + center.lat}>
              {items.map((p, i) => {
                const Icon = TYPE_ICON[p.type] ?? Hospital;
                return (
                  <motion.li key={`${p.name}-${i}`} variants={stagger.item} className={`provider glass ${i === active ? "active" : ""}`} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)}>
                    <span className={`prov-icon t-${p.type}`}>
                      <Icon size={18} aria-hidden />
                    </span>
                    <div className="prov-main">
                      <strong dir="ltr">{p.name}</strong>
                      <span className="muted small" dir="ltr">
                        {p.address}
                      </span>
                    </div>
                    <span className="dist" dir="ltr">
                      {p.distance_km.toLocaleString(lang === "en" ? "en" : "ur", { maximumFractionDigits: 1 })} {t("km")}
                    </span>
                    <div className="prov-actions">
                      {p.phone && (
                        <a className="icon-btn" href={`tel:${p.phone.replace(/[^+\d]/g, "")}`} aria-label={`${t("callNow")} ${p.name}`}>
                          <Phone size={16} />
                        </a>
                      )}
                      <a className="icon-btn" href={`https://www.openstreetmap.org/directions?to=${p.lat}%2C${p.lng}`} target="_blank" rel="noreferrer" aria-label={`${t("directions")} ${p.name}`}>
                        <Navigation size={16} />
                      </a>
                    </div>
                  </motion.li>
                );
              })}
            </motion.ul>
          )}
        </div>
      </div>
    </div>
  );
}
