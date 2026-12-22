import Link from "next/link";
import { Activity, Footprints, Flame, Plus, Timer } from "lucide-react";
import { loadDashboardData, loadProfile } from "@/lib/data";
import { StepsChart, HeartRateChart } from "@/components/charts";
import { PageFrame, SectionHead, StatCard } from "@/components/page-frame";
import { DataProvenance } from "@/components/app-shell";
import { HealthMetricForm } from "@/components/forms";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const profile = await loadProfile();
  if (!profile?.onboarded) redirect("/onboarding");
  const d = await loadDashboardData();
  const days = d.series7.filter((day) => day.steps > 0);
  const avg = days.length ? Math.round(days.reduce((a, x) => a + x.steps, 0) / days.length) : 0;
  return <PageFrame profile={profile} sync={d.sync} pathname="/activity" eyebrow="Move with intention" title="Activity, in" highlight="context." description="A clear view of your daily movement, based only on data you’ve actually logged or imported." actions={<Link className="btn btn-primary" href="#log"><Plus size={14} /> Log a measurement</Link>}>
    <div className="grid metric-grid" style={{ marginTop: 22 }}>
      <StatCard label="Steps today" value={d.todayMetrics.steps.toLocaleString("en-IN")} note={`${Math.round((d.todayMetrics.steps / profile.stepGoal) * 100)}% of your personal goal`} icon={<Footprints size={14} />} />
      <StatCard label="7-day average" value={avg.toLocaleString("en-IN")} unit="steps/day" note={`${days.length} of 7 days with records`} icon={<Activity size={14} />} />
      <StatCard label="Active calories" value={d.todayMetrics.activeCalories} unit="kcal" note="Wearable estimates are not exact" icon={<Flame size={14} />} />
      <StatCard label="Workout time" value={d.todayMetrics.workoutMinutes} unit="min today" note="Completed sessions only" icon={<Timer size={14} />} />
    </div>
    <SectionHead title="Your movement over the last month" note={<><DataProvenance source={d.todayMetrics.sources.steps} /> · Daily totals from recorded data</>} />
    <div className="card chart-card"><div className="chart-wrap" style={{ height: 220 }}><StepsChart data={d.series30} detailed target={profile.stepGoal} /></div></div>
    <SectionHead title="Heart-rate samples" note="A recorded series is not a diagnosis." />
    <div className="card chart-card"><div className="chart-title">Recorded readings · last 30 days</div><div className="chart-wrap" style={{ height: 200 }}><HeartRateChart data={d.series30} detailed /></div></div>
    <SectionHead title="Add a measurement" note="Manual records are attributed to you and timestamped." />
    <div className="card card-pad" id="log"><HealthMetricForm date={d.today} /></div>
  </PageFrame>;
}
