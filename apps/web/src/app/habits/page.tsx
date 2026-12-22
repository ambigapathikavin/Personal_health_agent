import Link from "next/link";
import { CheckSquare2, Plus, Target, Trophy } from "lucide-react";
import { deleteGoal, toggleGoalStatus, toggleHabit } from "@/lib/actions";
import { loadDashboardData, loadGoals, loadHabitCompletionRate, loadHabitsWithStatus, loadProfile } from "@/lib/data";
import { PageFrame, SectionHead, StatCard } from "@/components/page-frame";
import { AddGoalForm, AddHabitForm, GoalProgressForm } from "@/components/habit-actions";
import { redirect } from "next/navigation";

export const dynamic="force-dynamic";

export default async function HabitsPage(){
  const profile=await loadProfile();if(!profile?.onboarded)redirect("/onboarding");
  const d=await loadDashboardData();const habits=await loadHabitsWithStatus(d.today);const goals=await loadGoals();const rate=await loadHabitCompletionRate(d.today);
  return <PageFrame profile={profile} sync={d.sync} pathname="/habits" eyebrow="Small actions, steady progress" title="Build a rhythm that" highlight="feels like yours." description="Track habits and goals you choose. A streak is a record of consistency, not a judgement." actions={<Link className="btn btn-primary" href="#add-habit"><Plus size={13}/> Add a habit</Link>}>
    <div className="grid metric-grid" style={{marginTop:22}}><StatCard label="Habits you track" value={habits.length} note="All customisable" icon={<CheckSquare2 size={14}/>}/><StatCard label="Weekly completion" value={`${rate}%`} note="Based on logged check-ins"/><StatCard label="Active goals" value={goals.filter(g=>g.status==="active").length} note={`${goals.filter(g=>g.status==="completed").length} completed`} icon={<Target size={14}/>}/><StatCard label="Longest current streak" value={`${Math.max(0,...habits.map(h=>h.streak))}`} unit="days" note="From your logged check-ins" icon={<Trophy size={14}/>}/></div>
    <SectionHead title="Today’s check-in" note="Tap a box to mark a habit complete or undo it."/>
    <div className="card card-pad">{habits.length?habits.map(h=><form action={toggleHabit} key={h.id}><input type="hidden" name="habitId" value={h.id}/><input type="hidden" name="date" value={d.today}/><button className="check-row" style={{width:"100%",border:0,background:"transparent",textAlign:"left"}}><span className="check-left"><span className={`check-box${h.completedToday?" done":""}`}>{h.completedToday?"✓":""}</span><span><span className="check-text">{h.emoji} {h.title}</span><span className="list-meta" style={{display:"block",marginTop:3}}>{h.completedThisWeek}/{h.targetPerWeek} days this week</span></span></span><span className="check-streak">{h.streak>0?`✦ ${h.streak} day streak`:"Not yet today"}</span></button></form>):<div className="quiet-empty">No habits yet. Add one below.</div>}</div>
    <SectionHead title="Your goals" note="Progress remains editable; targets are yours to set."/>
    <div className="card card-pad">{goals.length?goals.map(g=>{const percent=Math.min(100,Math.round(g.currentValue/g.targetValue*100));return <div className="list-row" key={g.id}><div style={{flex:1,minWidth:0}}><div className="list-title">{g.title}</div><div className="list-meta">{g.currentValue} / {g.targetValue} {g.unit}{g.deadline?` · by ${g.deadline}`:""}</div><div className="metric-progress" style={{marginTop:7}}><div className="metric-progress-fill" style={{width:`${percent}%`}}/></div></div><div style={{display:"flex",alignItems:"center",gap:5}}><GoalProgressForm id={g.id} currentValue={g.currentValue} title={g.title}/><form action={toggleGoalStatus}><input type="hidden" name="id" value={g.id}/><button className="btn btn-quiet" type="submit">{g.status==="paused"?"Resume":"Pause"}</button></form><form action={deleteGoal}><input type="hidden" name="id" value={g.id}/><button className="btn btn-quiet" type="submit" aria-label={`Delete ${g.title}`}>×</button></form></div></div>}):<div className="quiet-empty">No goals yet. Create a goal that matters to you.</div>}</div>
    <div className="grid trend-grid"><div className="card card-pad" id="add-habit"><div className="chart-title">Create a habit</div><AddHabitForm/></div>
    <div className="card card-pad"><div className="chart-title">Create a goal</div><AddGoalForm/></div></div>
  </PageFrame>;
}
