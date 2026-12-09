import { lazy, Suspense, useEffect, useRef } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Layout } from "./components/Layout";
import { Skeleton } from "./components/ui";
import { usePrefersReducedMotion } from "./lib/app-context";
import Dashboard from "./pages/Dashboard";

const Scanner = lazy(() => import("./pages/Scanner"));
const Prescription = lazy(() => import("./pages/Prescription"));
const Lab = lazy(() => import("./pages/Lab"));
const Interactions = lazy(() => import("./pages/Interactions"));
const Medicines = lazy(() => import("./pages/Medicines"));
const Reminders = lazy(() => import("./pages/Reminders"));
const Records = lazy(() => import("./pages/Records"));
const Nearby = lazy(() => import("./pages/Nearby"));
const Emergency = lazy(() => import("./pages/Emergency"));
const Settings = lazy(() => import("./pages/Settings"));

function PageFallback() {
  return (
    <div className="page">
      <div className="glass panel">
        <Skeleton lines={5} height={22} />
      </div>
    </div>
  );
}

export default function App() {
  const location = useLocation();
  const reduced = usePrefersReducedMotion();
  const first = useRef(true);

  // Move focus to the new page for keyboard and screen-reader users, and reset scroll.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [location.pathname, reduced]);

  return (
    <Layout>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18, filter: "blur(6px)" }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -12, filter: "blur(4px)" }}
          transition={{ duration: reduced ? 0.1 : 0.32, ease: [0.22, 1, 0.36, 1] }}
        >
          <Suspense fallback={<PageFallback />}>
            <Routes location={location}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/scan" element={<Scanner />} />
              <Route path="/prescription" element={<Prescription />} />
              <Route path="/lab" element={<Lab />} />
              <Route path="/interactions" element={<Interactions />} />
              <Route path="/medicines" element={<Medicines />} />
              <Route path="/reminders" element={<Reminders />} />
              <Route path="/records" element={<Records />} />
              <Route path="/nearby" element={<Nearby />} />
              <Route path="/emergency" element={<Emergency />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Dashboard />} />
            </Routes>
          </Suspense>
        </motion.div>
      </AnimatePresence>
    </Layout>
  );
}
