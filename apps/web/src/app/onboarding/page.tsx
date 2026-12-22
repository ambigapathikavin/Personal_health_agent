import Link from "next/link";
import { Activity, ArrowRight, ShieldCheck, Waves } from "lucide-react";
import { loadProfile } from "@/lib/data";
import { OnboardingForm } from "@/components/forms";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const profile = await loadProfile();
  return (
    <main className="page" style={{ maxWidth: 850, paddingTop: 44 }}>
      <Link href="/" className="brand" style={{ padding: 0, marginBottom: 35 }}>
        <span className="brand-mark"><Waves size={19} /></span><span><span className="brand-name" style={{ display: "block" }}>Kavin Health</span><span className="brand-sub" style={{ display: "block" }}>Your personal health OS</span></span>
      </Link>
      <div className="eyebrow">A health space that’s yours</div>
      <h1 className="page-heading" style={{ marginTop: 8 }}>Let’s make this <strong>personal.</strong></h1>
      <p className="page-description" style={{ maxWidth: 630 }}>Your dashboard is ready with clearly labelled demo data. Add your own details when you’re comfortable — they stay on this device in this first build.</p>
      {profile?.mode === "demo" && <div className="card" style={{ marginTop: 18, padding: 14, display: "flex", alignItems: "flex-start", gap: 10 }}><Activity size={16} color="#dcb86e" /><div><div className="list-title">The demo stays separate</div><div className="list-meta" style={{ lineHeight: 1.6 }}>Saving this profile clears the sample records and starts a clean personal workspace. No demo measurements will be carried into your health history.</div></div></div>}
      <div className="card card-pad" style={{ marginTop: 17 }}>
        <OnboardingForm initialValues={profile && profile.mode === "personal" ? {
          name: profile.name,
          age: String(profile.age),
          heightCm: String(profile.heightCm),
          weightKg: String(profile.weightKg),
          targetWeightKg: profile.targetWeightKg ? String(profile.targetWeightKg) : "",
          fitnessGoal: profile.fitnessGoal,
          activityLevel: profile.activityLevel,
          dietaryPreference: profile.dietaryPreference,
          allergies: profile.allergies,
          equipment: profile.equipment,
          workoutMinutes: String(profile.workoutMinutes),
          sleepHours: String(profile.sleepTargetMin / 60),
          waterTargetMl: String(profile.waterTargetMl),
          stepGoal: String(profile.stepGoal),
          calorieTarget: profile.calorieTarget ? String(profile.calorieTarget) : "",
          proteinTargetG: String(profile.proteinTargetG),
        } : undefined} />
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 17 }}>
        <div className="source-note"><ShieldCheck size={12} /> Nothing is sent to an AI or health provider.</div>
        <Link href="/" className="btn btn-quiet">Back to overview <ArrowRight size={12} /></Link>
      </div>
    </main>
  );
}
