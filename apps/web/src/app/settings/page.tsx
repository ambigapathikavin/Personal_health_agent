import Link from "next/link";
import { ArrowRight, Heart, LockKeyhole, Smartphone, Sparkles } from "lucide-react";
import { loadHealthRecordSummary, loadProfile, loadSyncStatus } from "@/lib/data";
import { OnboardingForm } from "@/components/forms";
import { PageFrame, SectionHead } from "@/components/page-frame";
import { SettingsTools } from "@/components/settings-tools";
import { redirect } from "next/navigation";

export const dynamic="force-dynamic";

export default async function SettingsPage(){
  const profile=await loadProfile();if(!profile?.onboarded)redirect("/onboarding");
  const sync=await loadSyncStatus();const records=await loadHealthRecordSummary();
  return <PageFrame profile={profile} sync={sync} pathname="/settings" eyebrow="Your data, your choices" title="Make this space" highlight="work for you." description="Update your targets, dietary preferences, privacy settings and data exports. This prototype stores data locally; cloud sync and account auth are not configured yet.">
    <SectionHead title="Profile and personal goals" note="All fields are optional to revise; unknown values stay explicitly unknown."/>
    <div className="card card-pad"><OnboardingForm initialValues={{name:profile.name,age:String(profile.age),heightCm:String(profile.heightCm),weightKg:String(profile.weightKg),targetWeightKg:profile.targetWeightKg?String(profile.targetWeightKg):"",fitnessGoal:profile.fitnessGoal,activityLevel:profile.activityLevel,dietaryPreference:profile.dietaryPreference,allergies:profile.allergies,equipment:profile.equipment,workoutMinutes:String(profile.workoutMinutes),sleepHours:String(profile.sleepTargetMin/60),waterTargetMl:String(profile.waterTargetMl),stepGoal:String(profile.stepGoal),calorieTarget:profile.calorieTarget?String(profile.calorieTarget):"",proteinTargetG:String(profile.proteinTargetG)}}/></div>
    <SectionHead title="Device connections" note="No watch data is assumed or fabricated."/>
    <div className="grid trend-grid" id="connections">
      <div className="card card-pad"><div className="device-status"><span className="device-icon"><Smartphone size={16}/></span><span><span className="device-title" style={{display:"block"}}>Android Health Connect</span><span className="device-sub" style={{display:"block"}}>Connection requires the native Android companion app and user-approved permissions. This web prototype does not claim a device connection.</span></span></div><div className="list-row"><span className="list-title">Health Connect service</span><span className="pill-demo">Not tested</span></div><div className="list-row"><span className="list-title">realme Link source</span><span className="pill-demo">Not verified</span></div><div className="list-row"><span className="list-title">Realme Watch S2</span><span className="pill-demo">Not connected</span></div><p className="field-help" style={{marginTop:10}}>Next technical milestone: check each record type separately on the iQOO Neo 10R, then display only verified sources. A realme Link sync in the companion app is not proof of Health Connect export.</p></div>
      <div className="card card-pad"><div className="device-status"><span className="device-icon"><Heart size={16}/></span><span><span className="device-title" style={{display:"block"}}>Current data workspace</span><span className="device-sub" style={{display:"block"}}>{sync.detail}</span></span></div><div className="list-row"><span className="list-title">Workspace mode</span><span className={profile.mode==="demo"?"pill-demo":"pill-personal"}>{profile.mode==="demo"?"Demo":"Personal"}</span></div><div className="list-row"><span className="list-title">Stored health records</span><span className="list-value">{sync.recordCount}</span></div><div className="list-row"><span className="list-title">Last record</span><span className="list-value">{sync.lastRecordAt??"—"}</span></div></div>
    </div>
    <SectionHead title="AI and privacy" note="No model API is configured; the current coach is local and deterministic."/>
    <div className="card card-pad"><div className="grid trend-grid"><div className="device-status"><span className="device-icon"><Sparkles size={15}/></span><span><span className="device-title" style={{display:"block"}}>External AI sharing</span><span className="device-sub" style={{display:"block"}}>Off. Your records are not sent to OpenRouter, OpenAI, Gemini, Groq or any other model.</span></span></div><div className="device-status"><span className="device-icon"><LockKeyhole size={15}/></span><span><span className="device-title" style={{display:"block"}}>Authentication and cloud RLS</span><span className="device-sub" style={{display:"block"}}>Not configured. This local-first build is not a production multi-user service. Do not deploy with personal health data yet.</span></span></div></div></div>
    <SectionHead title="Data summary" note="Record counts grouped by type; no record values shown here."/>
    <div className="card card-pad"><div className="data-table-wrap"><table className="data-table"><thead><tr><th>Record type</th><th>Count</th><th>First date</th><th>Latest date</th><th>Source labels</th></tr></thead><tbody>{records.length?records.map(r=><tr key={r.type}><td>{r.type.replaceAll("_"," ")}</td><td>{r.count}</td><td>{r.earliest}</td><td>{r.latest}</td><td>{r.sources}</td></tr>):<tr><td colSpan={5}>No health measurements are logged.</td></tr>}</tbody></table></div></div>
    <SectionHead title="Export and delete" note="Your data is sensitive. Keep downloaded backups private."/>
    <SettingsTools mode={profile.mode}/>
    <div className="page-footer"><span>For local development only. Supabase Auth, per-user Row Level Security and production backups must be configured before using this with private records.</span><Link href="/health">Health signals <ArrowRight size={11}/></Link></div>
  </PageFrame>;
}
