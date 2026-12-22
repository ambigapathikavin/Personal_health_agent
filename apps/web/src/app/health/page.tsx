import Link from "next/link";
import { Activity, ArrowRight, Heart, HeartPulse, Plus, ShieldCheck, Weight } from "lucide-react";
import { loadDashboardData, loadProfile, loadWeightHistory } from "@/lib/data";
import { PageFrame, SectionHead, StatCard } from "@/components/page-frame";
import { WeightChart } from "@/components/charts";
import { HealthMetricForm } from "@/components/forms";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function HealthPage() {
  const profile = await loadProfile();
  if (!profile?.onboarded) redirect("/onboarding");
  const d = await loadDashboardData();
  const weights = await loadWeightHistory(60);
  return <PageFrame profile={profile} sync={d.sync} pathname="/health" eyebrow="Signals, not diagnoses" title="Your body’s" highlight="bigger picture." description="Explore trends, understand where each record comes from, and keep your own wellness data in context." actions={<Link className="btn btn-primary" href="#log"><Plus size={14} /> Add a reading</Link>}>
    <div className="grid metric-grid" style={{ marginTop: 22 }}>
      <StatCard label="Resting heart rate" value={d.todayMetrics.restingHr ?? "—"} unit={d.todayMetrics.restingHr ? "bpm" : ""} note={d.todayMetrics.sources.restingHr === "none" ? "Not recorded today" : `Source: ${d.todayMetrics.sources.restingHr}`} icon={<HeartPulse size={14} />} />
      <StatCard label="Latest weight" value={weights.at(-1)?.weightKg ?? "—"} unit={weights.length ? "kg" : ""} note={weights.length ? `${weights.at(-1)?.date} · ${weights.at(-1)?.source}` : "Not entered"} icon={<Weight size={14} />} />
      <StatCard label="Oxygen saturation" value={d.todayMetrics.spo2 ?? "—"} unit={d.todayMetrics.spo2 ? "%" : ""} note={d.todayMetrics.sources.steps === "demo" ? "Sample demo reading" : "Only when recorded"} icon={<Heart size={14} />} />
      <StatCard label="Readiness signal" value={d.readiness.score ?? "—"} unit={d.readiness.score ? "/100" : ""} note={d.readiness.label} icon={<Activity size={14} />} />
    </div>
    <SectionHead title="A transparent personal readiness signal" note="Lifestyle context only · no clinical meaning" />
    <div className="card card-pad">
      <p className="page-description" style={{ marginTop: 0 }}>The score is a weighted average of available signals: sleep duration (25%), self-rated sleep quality (10%), resting heart rate versus your 14-day personal baseline (20%), steps against your own goal (25%) and water against your own target (15%). Missing signals are excluded, and a score is shown only when at least three contributors exist.</p>
      <div className="grid" style={{ gap: 7, marginTop: 14 }}>{d.readiness.components.map((c)=><div className="readiness-line" key={c.key}><span>{c.label} · {c.weight*100}% weight</span><strong>{c.score===null?`Unavailable — ${c.detail}`:`${c.score}/100 — ${c.detail}`}</strong></div>)}</div>
      <div className="source-note" style={{ marginTop: 13 }}><ShieldCheck size={12}/> A high or low score is not a medical measurement. It is not validated to predict illness, injury, recovery or performance.</div>
    </div>
    <SectionHead title="Weight trend" note={`${weights.length} record${weights.length===1?"":"s"} · your input or imported data`} />
    <div className="card chart-card"><div className="chart-wrap" style={{ height: 200 }}><WeightChart data={weights} target={profile.targetWeightKg} /></div></div>
    <SectionHead title="Add a health record" note="Ranges are validated; this isn’t a medical-device interface." />
    <div className="card card-pad" id="log"><HealthMetricForm date={d.today} /></div>
    <div className="section-head"><Link href="/settings#connections" className="btn btn-quiet">Wearable & Health Connect status <ArrowRight size={12}/></Link></div>
  </PageFrame>;
}
