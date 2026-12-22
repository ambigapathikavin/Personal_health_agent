import Link from "next/link";
import { Activity, ArrowRight, BarChart3, Moon, Weight } from "lucide-react";
import { loadDashboardData, loadProfile, loadWeightHistory } from "@/lib/data";
import { PageFrame, SectionHead, StatCard } from "@/components/page-frame";
import { StepsChart, HeartRateChart, WeightChart } from "@/components/charts";
import { formatMinutes } from "@/lib/utils";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage(){
  const profile=await loadProfile();if(!profile?.onboarded)redirect("/onboarding");
  const d=await loadDashboardData();const weights=await loadWeightHistory(90);
  const current=d.series7.slice(-7);const previous=d.series30.slice(-14,-7);
  const avg=(xs:number[])=>xs.length?Math.round(xs.reduce((a,b)=>a+b,0)/xs.length):0;
  const curSteps=current.filter(x=>x.steps>0).map(x=>x.steps);const prevSteps=previous.filter(x=>x.steps>0).map(x=>x.steps);
  const curSleep=current.filter(x=>x.sleepMinutes>0).map(x=>x.sleepMinutes);const prevSleep=previous.filter(x=>x.sleepMinutes>0).map(x=>x.sleepMinutes);
  const stepChange=curSteps.length&&prevSteps.length?Math.round(((avg(curSteps)-avg(prevSteps))/avg(prevSteps))*100):null;
  const sleepChange=curSleep.length&&prevSleep.length?avg(curSleep)-avg(prevSleep):null;
  return <PageFrame profile={profile} sync={d.sync} pathname="/analytics" eyebrow="Patterns over time" title="See the shape of" highlight="your progress." description="Simple calculations from real logged records. A trend can describe a change; it cannot, by itself, explain its cause." actions={<Link className="btn" href="/coach"><BarChart3 size={13}/> Ask for a report</Link>}>
    <div className="grid metric-grid" style={{marginTop:22}}><StatCard label="Steps · 7-day avg" value={avg(curSteps).toLocaleString("en-IN")} unit=" / day" note={stepChange===null?"Not enough paired weeks":`${stepChange>=0?"+":""}${stepChange}% vs prior 7 days`} icon={<Activity size={14}/>}/><StatCard label="Sleep · 7-day avg" value={curSleep.length?formatMinutes(avg(curSleep)):"—"} note={sleepChange===null?"Not enough paired nights":`${sleepChange>=0?"+":""}${sleepChange} min vs prior week`} icon={<Moon size={14}/>}/><StatCard label="Workouts this week" value={d.workoutsThisWeek} note={`${d.workoutsPreviousWeek} in the prior 7 days`}/><StatCard label="Weight entries" value={weights.length} note={weights.length?`${weights[0].weightKg}–${weights.at(-1)?.weightKg} kg recorded`: "No weight history"} icon={<Weight size={14}/>}/></div>
    <SectionHead title="Thirty days of steps" note={`${d.series30.filter(x=>x.steps>0).length} days with a record`}/>
     <div className="card chart-card"><div className="chart-wrap" style={{height:230}}><StepsChart data={d.series30} detailed target={profile.stepGoal}/></div></div>
     <div className="grid trend-grid"><div><SectionHead title="Heart-rate samples" note="Source values only; no clinical interpretation."/><div className="card chart-card"><div className="chart-wrap" style={{height:190}}><HeartRateChart data={d.series30} detailed/></div></div></div><div><SectionHead title="Weight history" note="Your entries only."/><div className="card chart-card"><div className="chart-wrap" style={{height:190}}><WeightChart data={weights} target={profile.targetWeightKg}/></div></div></div></div>
    <SectionHead title="Week-on-week comparison" note="Side-by-side descriptive statistics, not inferred causes."/>
    <div className="card card-pad"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>Metric</th><th>Last 7 days</th><th>Previous 7 days</th><th>Change</th><th>Data coverage</th></tr></thead><tbody><tr><td>Average steps/day</td><td>{avg(curSteps).toLocaleString("en-IN")}</td><td>{avg(prevSteps).toLocaleString("en-IN")}</td><td>{stepChange===null?"—":`${stepChange>=0?"+":""}${stepChange}%`}</td><td>{curSteps.length} / 7 vs {prevSteps.length} / 7 days</td></tr><tr><td>Average sleep/night</td><td>{curSleep.length?formatMinutes(avg(curSleep)):"—"}</td><td>{prevSleep.length?formatMinutes(avg(prevSleep)):"—"}</td><td>{sleepChange===null?"—":`${sleepChange>=0?"+":""}${sleepChange} min`}</td><td>{curSleep.length} / 7 vs {prevSleep.length} / 7 nights</td></tr><tr><td>Completed workouts</td><td>{d.workoutsThisWeek}</td><td>{d.workoutsPreviousWeek}</td><td>{d.workoutsThisWeek-d.workoutsPreviousWeek>=0?"+":""}{d.workoutsThisWeek-d.workoutsPreviousWeek}</td><td>Session logs</td></tr></tbody></table></div></div>
    <div className="source-note" style={{marginTop:12}}>Ask <Link href="/coach" style={{color:"var(--green)"}}>your local coach <ArrowRight size={11}/></Link> to explain what changed. It will distinguish observations from possible explanations.</div>
  </PageFrame>;
}
