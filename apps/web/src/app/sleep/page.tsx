import Link from "next/link";
import { Moon, Plus, ShieldAlert } from "lucide-react";
import { loadDashboardData, loadProfile, loadSleepEntries } from "@/lib/data";
import { PageFrame, SectionHead, StatCard } from "@/components/page-frame";
import { SleepForm } from "@/components/forms";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SleepPage() {
  const profile = await loadProfile();
  if (!profile?.onboarded) redirect("/onboarding");
  const d = await loadDashboardData();
  const history = await loadSleepEntries(14, d.today);
  const avg = history.length ? Math.round(history.reduce((a, x) => a + x.durationMin, 0) / history.length) : 0;
  return <PageFrame profile={profile} sync={d.sync} pathname="/sleep" eyebrow="Rest and recovery" title="A softer landing for" highlight="better days." description="Your sleep history, stages and self-rated quality. Wearable sleep stages are estimates; they don’t diagnose sleep conditions." actions={<Link className="btn btn-primary" href="#log"><Plus size={14} /> Add sleep log</Link>}>
    <div className="grid metric-grid" style={{ marginTop: 22 }}>
      <StatCard label="Last night" value={d.sleep ? `${Math.floor(d.sleep.durationMin / 60)}h ${d.sleep.durationMin % 60}m` : "—"} note={d.sleep ? `${d.sleep.quality}/5 self-rated` : "No record yet"} icon={<Moon size={14} />} />
      <StatCard label="Personal target" value={`${Math.floor(profile.sleepTargetMin / 60)}h ${profile.sleepTargetMin % 60}m`} note="Set in your profile" />
      <StatCard label="14-day average" value={history.length ? `${Math.floor(avg / 60)}h ${avg % 60}m` : "—"} note={`${history.length} logged nights`} />
      <StatCard label="Sleep consistency" value={history.length >= 3 ? `${Math.max(0,100-Math.round((Math.max(...history.map(x=>x.durationMin))-Math.min(...history.map(x=>x.durationMin)))/5))}%` : "—"} note={history.length >= 3 ? "Duration regularity, not a health score" : "Needs 3 nights of data"} />
    </div>
    <SectionHead title="Your recent nights" note="No gaps are filled with estimates." />
    <div className="card card-pad">
      {history.length ? <div className="data-table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Duration</th><th>Deep</th><th>REM</th><th>Light</th><th>Self-rating</th><th>Source</th></tr></thead><tbody>{[...history].reverse().map((x)=><tr key={x.id}><td>{x.date}</td><td>{Math.floor(x.durationMin/60)}h {x.durationMin%60}m</td><td>{x.deepMin}m</td><td>{x.remMin}m</td><td>{x.lightMin}m</td><td>{x.quality}/5</td><td>{x.source==="demo"?"Demo":"Manual"}</td></tr>)}</tbody></table></div> : <div className="quiet-empty">No sleep records yet. Add a manual sleep log below or connect a supported Health Connect source.</div>}
    </div>
    <SectionHead title="Log a night’s sleep" note="Only enter sleep-stage minutes if you have a source for them." />
    <div className="card card-pad" id="log"><SleepForm date={d.today} /></div>
    <div className="source-note" style={{ marginTop: 12 }}><ShieldAlert size={12}/> This app offers wellness tracking, not sleep medicine.</div>
  </PageFrame>;
}
