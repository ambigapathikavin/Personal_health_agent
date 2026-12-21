"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Check, ChevronLeft, ChevronRight, CirclePause, CirclePlay, RotateCcw, X } from "lucide-react";
import { completeWorkoutSession } from "@/lib/actions";
import type { WorkoutPlan } from "@/lib/types";
import { toast } from "sonner";

export function WorkoutPlayer({ plan }: { plan: WorkoutPlan }) {
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [current, setCurrent] = useState(0);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [saving, startTransition] = useTransition();
  useEffect(() => {
    if (!open || !running) return;
    const handle = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(handle);
  }, [open, running]);
  const exercise = plan.exercises[current];
  const time = useMemo(() => `${String(Math.floor(elapsed / 60)).padStart(2,"0")}:${String(elapsed%60).padStart(2,"0")}`, [elapsed]);
  const exerciseList = [...plan.warmup.map((name)=>({name,sets:1,reps:"1 round",restSec:0,target:"Warm-up",instructions:"Move at an easy pace, and stop if you feel pain."})),...plan.exercises,...plan.cooldown.map((name)=>({name,sets:1,reps:"1 round",restSec:0,target:"Cool-down",instructions:"Breathe normally and stay within a comfortable range."}))];
  function finish() {
    startTransition(async()=>{
      const result=await completeWorkoutSession({
        name:plan.title,category:plan.category,durationMin:Math.max(1,Math.round(elapsed/60)||plan.durationMin),
        calories:plan.estimatedCalories,exercises:plan.exercises.map((e)=>({...e,completed:done.has(plan.exercises.indexOf(e))})),
      });
      if (result.ok) {
        toast.success(result.message);
      } else {
        toast.error(result.message);
      }
      setRunning(false);setOpen(false);
    });
  }
  if(!open) return <button className="btn btn-primary" onClick={()=>{setOpen(true);setRunning(false);setElapsed(0);setCurrent(0);setDone(new Set());}}>Start workout <ChevronRight size={14}/></button>;
  return <div role="dialog" aria-modal="true" aria-label="Workout player" className="card" style={{position:"fixed",inset:"4vh 3vw",zIndex:90,overflow:"auto",padding:"clamp(17px,4vw,42px)",background:"rgba(10,14,12,.98)",boxShadow:"0 30px 100px rgba(0,0,0,.65)"}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:15}}><div><div className="eyebrow">Your workout · {plan.category}</div><h2 className="page-heading" style={{fontSize:25}}>{plan.title}</h2></div><button className="icon-btn" onClick={()=>{setOpen(false);setRunning(false);}} aria-label="Close workout"><X size={16}/></button></div>
    <div style={{display:"flex",justifyContent:"center",alignItems:"center",gap:14,margin:"26px 0"}}><span className="readiness-number" style={{fontVariantNumeric:"tabular-nums"}}>{time}</span><button className="btn" onClick={()=>setRunning((v)=>!v)}>{running?<CirclePause size={16}/>:<CirclePlay size={16}/>} {running?"Pause":"Resume timer"}</button><button className="btn btn-quiet" onClick={()=>setElapsed(0)} aria-label="Reset timer"><RotateCcw size={13}/></button></div>
    <div style={{maxWidth:620,margin:"0 auto"}}>
      <div className="section-meta" style={{textAlign:"center"}}>MOVEMENT {current+1} OF {exerciseList.length}</div>
      <div className="card card-pad" style={{marginTop:10}}>
        <div className="eyebrow">{exercise.target}</div><h3 className="page-heading" style={{fontSize:24,marginTop:7}}>{exercise.name}</h3>
        <div style={{display:"flex",gap:12,marginTop:10,color:"#9ba79f",fontSize:11}}><span>{exercise.sets} set{exercise.sets===1?"":"s"}</span><span>·</span><span>{exercise.reps}</span>{exercise.restSec>0&&<><span>·</span><span>{exercise.restSec}s rest</span></>}</div>
        <p className="page-description" style={{lineHeight:1.8,marginTop:14}}>{exercise.instructions}</p>
        {current>=plan.warmup.length&&current<plan.warmup.length+plan.exercises.length&&<button className={`btn ${done.has(current-plan.warmup.length)?"":"btn-primary"}`} style={{marginTop:12}} onClick={()=>{const i=current-plan.warmup.length;setDone((old)=>{const n=new Set(old);if(n.has(i)){n.delete(i);}else{n.add(i);}return n;});}}>{done.has(current-plan.warmup.length)?<><Check size={13}/> Completed</>:"Mark complete"}</button>}
      </div>
      <div style={{display:"flex",justifyContent:"space-between",marginTop:13}}><button className="btn" disabled={current===0} onClick={()=>setCurrent((i)=>Math.max(0,i-1))}><ChevronLeft size={14}/> Previous</button>{current<exerciseList.length-1?<button className="btn btn-primary" onClick={()=>setCurrent((i)=>i+1)}>Next movement <ChevronRight size={14}/></button>:<button className="btn btn-primary" disabled={saving} onClick={finish}>{saving?"Saving…":"Finish workout"}</button>}</div>
      <div className="source-note" style={{marginTop:13}}>Stop if you feel pain, dizziness or unusual breathlessness. Estimated calories are rough guidance only.</div>
    </div>
  </div>;
}
