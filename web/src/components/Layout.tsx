import { useEffect, useId, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard,
  ScanLine,
  FileText,
  FlaskConical,
  GitCompareArrows,
  Bell,
  FolderHeart,
  MapPin,
  Siren,
  Pill,
  Settings,
  Menu,
  X,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useApp } from "../lib/app-context";
import { LANGUAGES, type StringKey } from "../i18n/strings";
import { api } from "../api/client";

export const NAV: { to: string; key: StringKey; icon: typeof ScanLine; color: string }[] = [
  { to: "/", key: "dashboard", icon: LayoutDashboard, color: "#22d3ee" },
  { to: "/scan", key: "scanMedicine", icon: ScanLine, color: "#22d3ee" },
  { to: "/prescription", key: "readPrescription", icon: FileText, color: "#a78bfa" },
  { to: "/lab", key: "labReport", icon: FlaskConical, color: "#34d399" },
  { to: "/interactions", key: "drugInteractions", icon: GitCompareArrows, color: "#f59e0b" },
  { to: "/medicines", key: "medicines", icon: Pill, color: "#f472b6" },
  { to: "/reminders", key: "reminders", icon: Bell, color: "#60a5fa" },
  { to: "/records", key: "healthRecords", icon: FolderHeart, color: "#c084fc" },
  { to: "/nearby", key: "nearbyCare", icon: MapPin, color: "#2dd4bf" },
  { to: "/emergency", key: "emergencyHub", icon: Siren, color: "#fb7185" },
  { to: "/settings", key: "settings", icon: Settings, color: "#94a3b8" },
];

const MOBILE_TABS = ["/", "/scan", "/reminders", "/records", "/emergency"];

function ServerStatus() {
  const { t } = useApp();
  const [online, setOnline] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    const ping = () =>
      api
        .health()
        .then(() => alive && setOnline(true))
        .catch(() => alive && setOnline(false));
    ping();
    const id = window.setInterval(ping, 20000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);
  if (online === null) return null;
  return (
    <div className={`server-pill ${online ? "on" : "off"}`} title={online ? "API online" : t("serverOffline")} role="status">
      {online ? <Wifi size={14} /> : <WifiOff size={14} />}
      <span>{online ? "API" : "Offline"}</span>
    </div>
  );
}

export function LanguageSwitch() {
  const { lang, setLang, t } = useApp();
  return (
    <div className="lang-switch" role="radiogroup" aria-label={t("language")}>
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          role="radio"
          aria-checked={lang === l.code}
          className={lang === l.code ? "active" : ""}
          onClick={() => setLang(l.code)}
          lang={l.code}
        >
          {lang === l.code && <motion.span layoutId="lang-pill" className="lang-pill" transition={{ type: "spring", stiffness: 400, damping: 30 }} />}
          <span className="lang-label">{l.native}</span>
        </button>
      ))}
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { t } = useApp();
  const location = useLocation();
  const [drawer, setDrawer] = useState(false);

  useEffect(() => setDrawer(false), [location.pathname]);

  const links = (
    <nav aria-label="Main">
      <ul className="nav-list">
        {NAV.map(({ to, key, icon: Icon, color }) => (
          <li key={to}>
            <NavLink to={to} end={to === "/"} className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`} style={{ ["--accent" as string]: color }}>
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-active" className="nav-active" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
                  <Icon size={19} aria-hidden />
                  <span>{t(key)}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );

  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        {t("skipToContent")}
      </a>
      <div className="bg-aurora" aria-hidden>
        <span className="blob b1" />
        <span className="blob b2" />
        <span className="blob b3" />
        <span className="grid" />
      </div>

      <aside className="sidebar glass">
        <Brand />
        {links}
        <div className="sidebar-foot">
          <ServerStatus />
        </div>
      </aside>

      <header className="topbar">
        <button className="icon-btn menu-btn" aria-label="Menu" aria-expanded={drawer} onClick={() => setDrawer(true)}>
          <Menu size={20} />
        </button>
        <div className="topbar-brand">
          <Brand compact />
        </div>
        <div className="topbar-right">
          <ServerStatus />
          <LanguageSwitch />
        </div>
      </header>

      <AnimatePresence>
        {drawer && (
          <>
            <motion.div className="drawer-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
            <motion.aside
              className="drawer glass"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 34 }}
              aria-label="Navigation"
            >
              <div className="drawer-head">
                <Brand />
                <button className="icon-btn" aria-label={t("close")} onClick={() => setDrawer(false)}>
                  <X size={20} />
                </button>
              </div>
              {links}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <main id="main" className="main" tabIndex={-1}>
        {children}
      </main>

      <nav className="tabbar glass" aria-label="Quick">
        {NAV.filter((n) => MOBILE_TABS.includes(n.to)).map(({ to, key, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === "/"} className={({ isActive }) => `tab ${isActive ? "active" : ""}`}>
            <Icon size={20} aria-hidden />
            <span>{t(key)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  const { t } = useApp();
  const gid = `bm-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <NavLink to="/" className="brand" aria-label={t("appTitle")}>
      <span className="brand-mark" aria-hidden>
        <svg viewBox="0 0 64 64">
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#22d3ee" />
              <stop offset="1" stopColor="#a78bfa" />
            </linearGradient>
          </defs>
          <rect x="14" y="27" width="36" height="10" rx="5" fill={`url(#${gid})`} />
          <rect x="27" y="14" width="10" height="36" rx="5" fill={`url(#${gid})`} />
        </svg>
      </span>
      <span className={`brand-text ${compact ? "compact" : ""}`}>
        <strong>MediBridge</strong>
        <em>AI</em>
      </span>
    </NavLink>
  );
}
