import Link from "next/link";
import { Activity, ArrowRight, Dumbbell, Flame, Timer } from "lucide-react";
import { generateWorkoutPlan } from "@/lib/fitness";
import { loadDashboardData, loadProfile, loadWorkouts } from "@/lib/data";
import { PageFrame, SectionHead, StatCard } from "@/components/page-frame";
import { WorkoutPlayer } from "@/components/workout-player";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function WorkoutsPage() {
  const profile=await loadProfile();
  if(!profile?.onboarded) redirect("/onboarding");
  const d=await loadDashboardData();
  const history=await loadWorkouts(30);
  const plan=generateWorkoutPlan({profile,recentSessions:history,today:d.today});
  const completed=history.filter((w)=>w.completed).length;
  const minutes=history.filter((w)=>w.completed).reduce((a,w)=>a+w.durationMin,0);
  return <PageFrame profile={profile} sync={d.sync} pathname="/workouts" eyebrow="Train with purpose" title="Strength, skill and" highlight="recovery." description="A rule-based session built around your goal, available equipment, time and recent logged workload — no black-box plan generator." actions={<WorkoutPlayer plan={plan}/>}>
    <div className="grid metric-grid" style={{marginTop:22}}>
      <StatCard label="Sessions logged" value={completed} note="In your available history" icon={<Dumbbell size={14}/>}/>
      <StatCard label="Total training time" value={minutes} unit="min" note="Across recorded sessions" icon={<Timer size={14}/>}/>
      <StatCard label="This week" value={d.workoutsThisWeek} note="Completed workouts in the last 7 days" icon={<Activity size={14}/>}/>
      <StatCard label="Est. calories" value={history[0]?.calories??"—"} unit={history[0]?"kcal":""} note="Rough estimate; not a measurement" icon={<Flame size={14}/>}/>
    </div>
    <SectionHead title="Today’s suggested session" note="You can change the inputs in Settings."/>
    <div className="card card-pad" style={{background:"radial-gradient(ellipse at 80% 0%,rgba(185,247,124,.07),transparent 60%),linear-gradient(155deg,#151a18,#101413)"}}>
      <div className="chart-title-row"><div><span className="pill-personal">{plan.category} · {plan.level}</span><h2 className="page-heading" style={{fontSize:24,marginTop:10}}>{plan.title}</h2><div className="page-description">{plan.durationMin} min · {plan.focus} · ~{plan.estimatedCalories} kcal (estimate)</div></div><div className="heading-actions"><WorkoutPlayer plan={plan}/></div></div>
      <div className="grid trend-grid" style={{marginTop:17}}>
        <div><div className="eyebrow">Warm-up</div>{plan.warmup.map((e)=><div className="list-row" key={e}><span className="list-title">{e}</span><span className="list-meta">Easy pace</span></div>)}</div>
        <div><div className="eyebrow">Cool-down</div>{plan.cooldown.map((e)=><div className="list-row" key={e}><span className="list-title">{e}</span><span className="list-meta">Gentle</span></div>)}</div>
      </div>
      <SectionHead title="Main session" note={`${plan.exercises.length} movements · form before load`}/>
      {plan.exercises.map((exercise,i)=><div className="list-row" key={`${exercise.name}-${i}`}><div className="list-main"><span className="list-emoji">{String(i+1).padStart(2,"0")}</span><span><span className="list-title" style={{display:"block"}}>{exercise.name}</span><span className="list-meta" style={{display:"block"}}>{exercise.target}</span></span></div><div className="list-value">{exercise.sets} × {exercise.reps}</div></div>)}
      <div className="source-note" style={{marginTop:13}}>Why: {plan.rationale.join(" ")}</div>
    </div>
    <SectionHead title="Workout history" note="Manual sessions are personal logs, not watch readings." action={<Link className="btn btn-quiet" href="/analytics">View trends <ArrowRight size={12}/></Link>}/>
    <div className="card card-pad">{history.length?<div className="data-table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Session</th><th>Type</th><th>Duration</th><th>Calories (est.)</th><th>Source</th></tr></thead><tbody>{history.map((w)=><tr key={w.id}><td>{w.date}</td><td>{w.name}</td><td>{w.category}</td><td>{w.durationMin} min</td><td>{w.calories}</td><td>{w.isDemo?"Demo":"Manual"}</td></tr>)}</tbody></table></div>:<div className="quiet-empty">No workout sessions logged yet. Start today’s suggested session to build your history.</div>}</div>
  </PageFrame>;
}
