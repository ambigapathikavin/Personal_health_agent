import Link from "next/link";
import { Apple, Droplets, Plus, Sparkles } from "lucide-react";
import { loadDashboardData, loadFoodCatalog, loadProfile, loadMeals } from "@/lib/data";
import { PageFrame, SectionHead, StatCard } from "@/components/page-frame";
import { FoodLogForm, CustomFoodForm } from "@/components/forms";
import { logWater } from "@/lib/actions";
import { deleteFoodLog } from "@/lib/actions";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

const mealLabels = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snacks" } as const;

export default async function NutritionPage() {
  const profile = await loadProfile();
  if (!profile?.onboarded) redirect("/onboarding");
  const d = await loadDashboardData();
  const foods = await loadFoodCatalog();
  const meals = await loadMeals(d.today);
  const waterPct = Math.min(100, Math.round((d.todayMetrics.waterMl / profile.waterTargetMl) * 100));
  return <PageFrame profile={profile} sync={d.sync} pathname="/nutrition" eyebrow="Food, without the guesswork" title="Nourishment that" highlight="fits your life." description="Log portions, check estimates and build your own recipes. Food values vary with ingredients and cooking — edit or replace estimates whenever you have better information." actions={<Link className="btn btn-primary" href="#log"><Plus size={14}/> Log food</Link>}>
    <div className="grid metric-grid" style={{ marginTop: 22 }}>
      <StatCard label="Energy logged" value={Math.round(d.nutrition.calories).toLocaleString("en-IN")} unit="kcal" note={d.targets.calories ? `Personal target ${d.targets.calories.toLocaleString("en-IN")} kcal` : "No calorie target set"} icon={<Apple size={14}/>} />
      <StatCard label="Protein" value={Math.round(d.nutrition.proteinG)} unit="g" note={`Personal target ${Math.round(d.targets.proteinG)} g`} />
      <StatCard label="Carbs" value={Math.round(d.nutrition.carbsG)} unit="g" note="From logged food only" />
      <StatCard label="Fat" value={Math.round(d.nutrition.fatG)} unit="g" note="From logged food only" />
    </div>
    <SectionHead title="Your food today" note={`${d.nutrition.mealCount} entries · estimates are editable`} />
    <div className="grid trend-grid">
      <div className="card card-pad">
        {(["breakfast","lunch","dinner","snack"] as const).map((meal)=> <div className="meal-group" key={meal}><div className="meal-head">{mealLabels[meal]}<span>{meals[meal].reduce((a,x)=>a+x.calories,0)} kcal</span></div>{meals[meal].length?meals[meal].map((entry)=><div className="meal-entry" key={entry.id}><div><div className="meal-entry-name">{entry.foodName}</div><div className="meal-entry-meta">{entry.quantity} × {entry.servingLabel} · P {Math.round(entry.proteinG)}g · C {Math.round(entry.carbsG)}g · F {Math.round(entry.fatG)}g</div></div><div style={{ display:"flex", alignItems:"center", gap:8 }}><span className="meal-entry-kcal">{Math.round(entry.calories)} kcal</span><form action={deleteFoodLog}><input type="hidden" name="id" value={entry.id}/><button className="btn btn-quiet" type="submit" aria-label={`Delete ${entry.foodName}`}>×</button></form></div></div>):<div className="source-note" style={{ padding:"9px 0" }}>Nothing logged for this meal.</div>}</div>)}
        <div className="section-head" style={{ marginBottom: 8 }}><span className="section-meta">Protein {Math.round(d.nutrition.proteinG)}g / {Math.round(d.targets.proteinG)}g</span><span className="section-meta">Fibre {Math.round(d.nutrition.fiberG)}g</span></div>
      </div>
      <div className="card card-pad">
        <div className="chart-title-row"><div><div className="chart-title">Hydration</div><div className="chart-subtitle">Your personal target · not a universal prescription</div></div><Droplets size={15} color="#81d6c1"/></div>
        <div className="readiness-main" style={{ marginTop: 18 }}>
          <div className="readiness-ring" style={{ "--score":`${waterPct}%` } as React.CSSProperties}><div className="readiness-score"><div className="readiness-number" style={{fontSize:22}}>{waterPct}<span style={{fontSize:12}}>%</span></div><div className="readiness-outof">OF TARGET</div></div></div>
          <div className="readiness-copy"><div className="readiness-label">{d.todayMetrics.waterMl.toLocaleString("en-IN")} ml</div><div className="readiness-note">of {profile.waterTargetMl.toLocaleString("en-IN")} ml you set for yourself.</div><div className="readiness-note" style={{marginTop:6}}>Add a serving when you drink; you can adjust your target in Settings.</div></div>
        </div>
        <div style={{display:"flex",gap:7,flexWrap:"wrap",marginTop:15}}>
          {[150,250,350,500].map((ml)=><form action={logWater} key={ml}><input type="hidden" name="amountMl" value={ml}/><input type="hidden" name="date" value={d.today}/><button type="submit" className="btn btn-quiet">+ {ml} ml</button></form>)}
        </div>
      </div>
    </div>
    <SectionHead title="Add food to your diary" note="Local Indian and international catalog · editable personal estimates" />
    <div className="card card-pad" id="log"><FoodLogForm date={d.today} foods={foods} /></div>
    <SectionHead title="Create a food or recipe" note="Add values from your own recipe or product label." />
    <div className="card card-pad"><CustomFoodForm /></div>
    <SectionHead title="Meals that may fit today" note="Suggestions respect your saved dietary preferences and allergy filters." action={<Link className="btn btn-quiet" href="/coach"><Sparkles size={12}/> Ask your coach</Link>} />
    <div className="grid weekly-grid">{d.profile && ["idli","chapati","curd-rice"].map((id)=>{const food=foods.find(f=>f.id===id);return food?<div className="card card-pad" key={id}><div className="chart-title">{food.name}</div><div className="chart-subtitle" style={{marginTop:5}}>{food.servingLabel} · ~{food.calories} kcal</div><div className="list-meta" style={{marginTop:10}}>P {food.proteinG} g · C {food.carbsG} g · F {food.fatG} g · Fibre {food.fiberG} g</div><div className="source-note" style={{marginTop:10}}>Reference estimate · home cooking varies</div></div>:null})}</div>
  </PageFrame>;
}
