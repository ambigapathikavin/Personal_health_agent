import Link from "next/link";
import {
  Activity,
  Apple,
  BarChart3,
  BrainCircuit,
  CalendarDays,
  CheckSquare2,
  ChevronRight,
  Compass,
  Dumbbell,
  Heart,
  Moon,
  Settings2,
  ShieldCheck,
  Sparkles,
  Waves,
  type LucideIcon,
} from "lucide-react";
import type { Profile } from "@/lib/types";
import type { SyncStatus } from "@/lib/data";
import { formatDateLabel, todayStr } from "@/lib/utils";

const primary: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/", label: "Overview", icon: Compass },
  { href: "/health", label: "My Health", icon: Heart },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/sleep", label: "Sleep", icon: Moon },
];
const daily: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/nutrition", label: "Nutrition", icon: Apple },
  { href: "/workouts", label: "Workouts", icon: Dumbbell },
  { href: "/coach", label: "AI Coach", icon: BrainCircuit },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/habits", label: "Habits & goals", icon: CheckSquare2 },
];
const preferences: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: "/settings", label: "Settings", icon: Settings2 },
];

function NavGroup({
  label,
  items,
  pathname,
}: {
  label: string;
  items: Array<{ href: string; label: string; icon: LucideIcon }>;
  pathname: string;
}) {
  return (
    <>
      <div className="nav-label">{label}</div>
      <nav className="nav-list" aria-label={label}>
        {items.map(({ href, label: title, icon: Icon }) => {
          const active = pathname === href || (href !== "/" && pathname.startsWith(href));
          return (
            <Link key={href} href={href} className={`nav-link${active ? " active" : ""}`} aria-current={active ? "page" : undefined}>
              <span className="nav-icon"><Icon size={15} strokeWidth={1.65} /></span>
              {title}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function AppShell({
  children,
  profile,
  sync,
  pathname,
}: {
  children: React.ReactNode;
  profile: Profile;
  sync: SyncStatus;
  pathname: string;
}) {
  const active = [...primary, ...daily, ...preferences].find((item) => item.href === pathname) ?? primary[0];
  const bottomItems = [primary[0], daily[0], daily[1], daily[2], daily[4]];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link href="/" className="brand" aria-label="Kavin Health OS home">
          <div className="brand-mark"><Waves size={19} strokeWidth={2.2} /></div>
          <div>
            <div className="brand-name">Kavin Health</div>
            <div className="brand-sub">Personal health OS</div>
          </div>
        </Link>
        <NavGroup label="Your health" items={primary} pathname={pathname} />
        <NavGroup label="Daily life" items={daily} pathname={pathname} />
        <NavGroup label="Workspace" items={preferences} pathname={pathname} />
        <div className="sidebar-bottom">
          <Link href="/settings#connections" className="data-card">
            <span className="status-dot" aria-hidden="true" />
            <span>
              <span className="data-card-title" style={{ display: "block" }}>{sync.mode === "demo" ? "Demo workspace" : sync.label}</span>
              <span className="data-card-note" style={{ display: "block" }}>{sync.mode === "demo" ? "Clearly labelled sample data" : sync.detail}</span>
            </span>
            <ChevronRight size={13} style={{ marginLeft: "auto", color: "#647168" }} />
          </Link>
          <Link href="/settings" className="profile-mini">
            <span className="avatar">{profile.name.slice(0, 1).toUpperCase()}</span>
            <span>
              <span className="profile-name" style={{ display: "block" }}>{profile.name}</span>
              <span className="profile-note" style={{ display: "block" }}>Personal health space</span>
            </span>
            <Settings2 size={13} style={{ marginLeft: "auto", color: "#657169" }} />
          </Link>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-title">{active.label} <span style={{ color: "#4b5850", padding: "0 5px" }}>/</span> Kavin Health OS</div>
          <div className="topbar-right">
            <span className="date-pill"><CalendarDays size={12} /> {formatDateLabel(todayStr(), "long")}</span>
            <Link className="icon-btn" href="/coach" aria-label="Open AI coach"><Sparkles size={14} /></Link>
          </div>
        </header>
        {children}
        <nav className="bottom-nav" aria-label="Mobile navigation">
          {bottomItems.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href || (href !== "/" && pathname.startsWith(href));
            return <Link key={href} href={href} className={`bottom-link${isActive ? " active" : ""}`} aria-current={isActive ? "page" : undefined}><Icon /><span>{label === "Habits & goals" ? "Goals" : label}</span></Link>;
          })}
        </nav>
      </main>
    </div>
  );
}

export function DataProvenance({ source }: { source: string }) {
  const label = source === "demo" ? "Demo data" : source === "manual" ? "Manual log" : source === "health_connect" ? "Health Connect" : source === "mixed" ? "Mixed sources" : "No data";
  const demo = source === "demo";
  return <span className={demo ? "pill-demo" : "source-note"}>{demo ? <ShieldCheck size={10} /> : <span className="status-dot" style={{ width: 5, height: 5, background: source === "none" ? "#59645d" : "#80e5c0", boxShadow: "none" }} />} {label}</span>;
}
