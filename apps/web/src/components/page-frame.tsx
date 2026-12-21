import type { Profile } from "@/lib/types";
import type { SyncStatus } from "@/lib/data";
import { AppShell } from "./app-shell";

export function PageFrame({
  profile,
  sync,
  pathname,
  eyebrow,
  title,
  highlight,
  description,
  actions,
  children,
}: {
  profile: Profile;
  sync: SyncStatus;
  pathname: string;
  eyebrow: string;
  title: string;
  highlight?: string;
  description: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <AppShell profile={profile} sync={sync} pathname={pathname}>
      <div className="page fade-up">
        <div className="heading-row">
          <div>
            <div className="eyebrow">{eyebrow}</div>
            <h1 className="page-heading">{title}{highlight && <> <strong>{highlight}</strong></>}</h1>
            <p className="page-description">{description}</p>
          </div>
          {actions && <div className="heading-actions">{actions}</div>}
        </div>
        {children}
      </div>
    </AppShell>
  );
}

export function SectionHead({ title, note, action }: { title: string; note?: React.ReactNode; action?: React.ReactNode }) {
  return <div className="section-head"><div><h2 className="section-title">{title}</h2>{note && <div className="section-meta" style={{ marginTop: 4 }}>{note}</div>}</div>{action}</div>;
}

export function StatCard({ label, value, unit, note, icon }: { label: string; value: string | number; unit?: string; note: string; icon?: React.ReactNode }) {
  return <div className="card metric-card"><div className="metric-top"><span className="metric-label">{label}</span>{icon && <span className="metric-icon">{icon}</span>}</div><div className="metric-value">{value}<span className="metric-unit">{unit}</span></div><div className="metric-foot">{note}</div></div>;
}
