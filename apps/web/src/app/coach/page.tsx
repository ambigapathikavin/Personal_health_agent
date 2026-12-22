import { BrainCircuit, ShieldCheck, Sparkles } from "lucide-react";
import { loadAiMessages, loadDashboardData, loadProfile } from "@/lib/data";
import { CoachClient } from "@/components/coach-client";
import { PageFrame, SectionHead } from "@/components/page-frame";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function CoachPage(){
  const profile=await loadProfile();
  if(!profile?.onboarded)redirect("/onboarding");
  const d=await loadDashboardData();
  const messages=await loadAiMessages(60);
  return <PageFrame profile={profile} sync={d.sync} pathname="/coach" eyebrow="Grounded in your own records" title="Your coach, with" highlight="context." description="Ask about activity, food, sleep, workouts or trends. This free local coach uses deterministic calculations and your records — it does not invent missing health data." actions={<span className="pill-personal"><ShieldCheck size={11}/> Private local analysis</span>}>
    <div className="grid trend-grid" style={{marginTop:22}}>
      <CoachClient initialMessages={messages} mode={profile.mode}/>
      <div className="grid" style={{alignContent:"start",gap:10}}>
        <div className="card card-pad"><div className="chart-title-row"><div><div className="chart-title">What your coach can do</div><div className="chart-subtitle">Specific answers from your actual logs</div></div><BrainCircuit size={15} color="#b9f77c"/></div>{["Summarise logged activity and sleep","Check food diary and protein totals","Suggest a workout using your goals and equipment","Compare recent weeks when enough days are logged","Generate a grounded weekly report","Explain the transparent readiness signal"].map(x=><div className="list-row" key={x}><div className="list-main"><span className="status-dot"/><span className="list-title">{x}</span></div></div>)}</div>
        <div className="card card-pad"><div className="chart-title-row"><div><div className="chart-title">No data, no guess</div><div className="chart-subtitle">Your safety and privacy defaults</div></div><Sparkles size={14} color="#b9f77c"/></div><div className="insight-list" style={{marginTop:12}}>{["Missing records are described as missing, not made up.","The assistant cannot diagnose or recommend medicines.","Read-only by default; it cannot change your profile or logs.","No AI provider or health data is contacted by this local coach.","A watch estimate is never treated as a clinical result."].map(x=><div className="insight" key={x}><span className="insight-dot"/><span className="insight-body" style={{margin:0}}>{x}</span></div>)}</div></div>
      </div>
    </div>
    <SectionHead title="When AI providers are available" note="A future adapter can be enabled with explicit consent and a free-tier key; current replies are local and cost-free."/>
    <div className="card card-pad"><div className="source-note">Provider: local rules engine · Cost: $0 · External sharing: none · Model API: not configured</div></div>
  </PageFrame>;
}
