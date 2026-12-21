"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, RotateCcw, Trash2 } from "lucide-react";
import { clearAllWorkspaceData, resetDemoWorkspace } from "@/lib/actions";
import { toast } from "sonner";

export function SettingsTools({ mode }: { mode: string }) {
  const [pending,startTransition]=useTransition();const router=useRouter();
  return <div className="grid trend-grid">
    {mode==="demo"&&<div className="card card-pad"><div className="chart-title">Demo data</div><div className="page-description">Recreate the sample records after experimenting. This erases the current demo workspace only.</div><button className="btn" style={{marginTop:13}} disabled={pending} onClick={()=>startTransition(async()=>{const r=await resetDemoWorkspace();if(r.ok){toast.success(r.message);}else{toast.error(r.message);}router.refresh();})}><RotateCcw size={13}/> Regenerate demo data</button></div>}
    <div className="card card-pad"><div className="chart-title">Your data</div><div className="page-description">Export a JSON backup to this device, or delete health logs while keeping your profile.</div><div style={{display:"flex",flexWrap:"wrap",gap:8,marginTop:13}}><a className="btn" href="/api/export"><Download size={13}/> Download JSON backup</a><button className="btn" disabled={pending} onClick={()=>{if(!window.confirm("Permanently delete all food, health, sleep, workout, water, habit, goal and coach logs? Your profile will be kept. Download a backup first if you may need these records."))return;startTransition(async()=>{const r=await clearAllWorkspaceData();if(r.ok){toast.success(r.message);}else{toast.error(r.message);}router.refresh();});}}><Trash2 size={13}/> Delete all logs</button></div></div>
  </div>;
}
