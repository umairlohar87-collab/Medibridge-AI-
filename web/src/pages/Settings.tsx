import { Settings as Cog, Languages, ShieldCheck, Server } from "lucide-react";
import { useApp } from "../lib/app-context";
import { api } from "../api/client";
import { LanguageSwitch } from "../components/Layout";
import { Disclaimer, Notice, PageHeader } from "../components/ui";
import { DeleteMyData } from "./Records";
import { useAsync } from "../lib/useAsync";

export default function Settings() {
  const { t } = useApp();
  const health = useAsync(() => api.health(), []);
  return (
    <div className="page narrow">
      <PageHeader icon={<Cog size={26} />} title={t("settings")} />

      <section className="glass panel">
        <h2 className="section-title">
          <Languages size={18} aria-hidden /> {t("language")}
        </h2>
        <p className="muted">{t("languageSubtitle")}</p>
        <LanguageSwitch />
      </section>

      <section className="glass panel">
        <h2 className="section-title">
          <Server size={18} aria-hidden /> API
        </h2>
        {health.loading ? null : health.error ? (
          <Notice tone="danger">{t("serverOffline")}</Notice>
        ) : (
          <Notice tone="ok">MediBridge API: {health.data?.status}</Notice>
        )}
      </section>

      <section className="glass panel">
        <h2 className="section-title">
          <ShieldCheck size={18} aria-hidden /> {t("privacy")}
        </h2>
        <p className="muted">{t("deleteMyDataConfirm")}</p>
        <DeleteMyData />
      </section>

      <Disclaimer />
    </div>
  );
}
