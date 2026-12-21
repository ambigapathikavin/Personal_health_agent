"use client";

import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { addCustomFood, completeOnboarding, logFood, logHealthMetric, logSleep } from "@/lib/actions";
import type { FoodItem } from "@/lib/types";

const initial = { ok: false, message: "" };

function SubmitButton({ children, className = "btn btn-primary" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} type="submit" disabled={pending}>{pending ? "Saving…" : children}</button>;
}

function ResultMessage({ state }: { state: { ok: boolean; message: string } }) {
  useEffect(() => {
    if (!state.message) return;
    if (state.ok) {
      toast.success(state.message);
    } else {
      toast.error(state.message);
    }
  }, [state]);
  return state.message ? <span className={`action-message${state.ok ? "" : " error"}`} role="status">{state.message}</span> : null;
}

export function OnboardingForm({ initialValues = {} }: { initialValues?: Record<string, string> }) {
  const [state, action] = useActionState(completeOnboarding, initial);
  return (
    <form action={action}>
      <div className="form-grid">
        <div className="field"><label htmlFor="name">Your name</label><input id="name" name="name" placeholder="What should we call you?" defaultValue={initialValues.name} required /></div>
        <div className="field"><label htmlFor="age">Age</label><input id="age" name="age" type="number" min="13" max="100" placeholder="Enter your age" defaultValue={initialValues.age} required /></div>
        <div className="field"><label htmlFor="sex">Sex (optional context)</label><select id="sex" name="sex" defaultValue="unspecified"><option value="unspecified">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></div>
        <div className="field"><label htmlFor="heightCm">Height (cm)</label><input id="heightCm" name="heightCm" type="number" min="100" max="250" step="0.1" placeholder="Not filled in" defaultValue={initialValues.heightCm} required /></div>
        <div className="field"><label htmlFor="weightKg">Current weight (kg)</label><input id="weightKg" name="weightKg" type="number" min="25" max="350" step="0.1" placeholder="Not filled in" defaultValue={initialValues.weightKg} required /></div>
        <div className="field"><label htmlFor="targetWeightKg">Target weight (optional)</label><input id="targetWeightKg" name="targetWeightKg" type="number" min="25" max="350" step="0.1" placeholder="Leave blank if you prefer" defaultValue={initialValues.targetWeightKg} /></div>
        <div className="field"><label htmlFor="fitnessGoal">Fitness goal</label><select id="fitnessGoal" name="fitnessGoal" defaultValue={initialValues.fitnessGoal ?? "Build strength and improve energy"} required><option>Build strength and improve energy</option><option>Improve fitness and endurance</option><option>Build healthy movement habits</option><option>Lose weight at a sustainable pace</option><option>Maintain fitness and feel good</option><option>Recover and improve mobility</option></select></div>
        <div className="field"><label htmlFor="activityLevel">Current activity level</label><select id="activityLevel" name="activityLevel" defaultValue={initialValues.activityLevel ?? "Moderately active"}><option>Sedentary</option><option>Lightly active</option><option>Moderately active</option><option>Very active</option></select></div>
        <div className="field"><label htmlFor="dietaryPreference">Dietary preference</label><select id="dietaryPreference" name="dietaryPreference" defaultValue={initialValues.dietaryPreference ?? "Vegetarian and non-vegetarian options"}><option>Vegetarian and non-vegetarian options</option><option>Vegetarian</option><option>Vegan</option><option>Non-vegetarian</option><option>Eggetarian</option><option>No preference</option></select></div>
        <div className="field"><label htmlFor="allergies">Food allergies (optional)</label><input id="allergies" name="allergies" placeholder="e.g. peanuts, milk" defaultValue={initialValues.allergies} /><span className="field-help">Used to filter meal suggestions only. Always check food labels.</span></div>
        <div className="field"><label htmlFor="equipment">Available workout equipment</label><input id="equipment" name="equipment" placeholder="Bodyweight, dumbbells, bands…" defaultValue={initialValues.equipment ?? "Bodyweight, dumbbells, yoga mat, resistance bands"} /></div>
        <div className="field"><label htmlFor="workoutMinutes">Available workout time (min)</label><input id="workoutMinutes" name="workoutMinutes" type="number" min="10" max="180" defaultValue={initialValues.workoutMinutes ?? "45"} /></div>
        <div className="field"><label htmlFor="sleepHours">Sleep target (hours)</label><input id="sleepHours" name="sleepHours" type="number" min="4" max="12" step="0.25" defaultValue={initialValues.sleepHours ?? "7.5"} /></div>
        <div className="field"><label htmlFor="waterTargetMl">Daily water target (ml)</label><input id="waterTargetMl" name="waterTargetMl" type="number" min="500" max="8000" step="100" defaultValue={initialValues.waterTargetMl ?? "2500"} /><span className="field-help">Choose your own target; this is not medical advice.</span></div>
        <div className="field"><label htmlFor="stepGoal">Daily step goal</label><input id="stepGoal" name="stepGoal" type="number" min="1000" max="60000" step="500" defaultValue={initialValues.stepGoal ?? "8000"} /></div>
        <div className="field"><label htmlFor="calorieTarget">Calorie target (optional)</label><input id="calorieTarget" name="calorieTarget" type="number" min="800" max="8000" step="50" placeholder="Leave blank to avoid estimates" defaultValue={initialValues.calorieTarget} /><span className="field-help">Targets are user-set estimates, not prescriptions.</span></div>
        <div className="field"><label htmlFor="proteinTargetG">Protein target (g)</label><input id="proteinTargetG" name="proteinTargetG" type="number" min="20" max="400" step="5" defaultValue={initialValues.proteinTargetG ?? "60"} /></div>
        <input type="hidden" name="timezone" value="Asia/Kolkata" />
      </div>
      <div className="form-actions"><SubmitButton>Save my profile</SubmitButton><ResultMessage state={state} /></div>
    </form>
  );
}

export function FoodLogForm({ date, meal = "breakfast", compact = false, foods }: { date: string; meal?: string; compact?: boolean; foods: FoodItem[] }) {
  const [state, action] = useActionState(logFood, initial);
  return <form action={action} className={compact ? "form-grid" : "form-grid"}><input type="hidden" name="date" value={date} /><div className="field"><label htmlFor={`food-${meal}`}>Food from your catalog</label><select id={`food-${meal}`} name="foodId" required><option value="">Choose a food…</option>{foods.map((food)=><option value={food.id} key={food.id}>{food.name} — {Math.round(food.calories)} kcal · {food.servingLabel}</option>)}</select></div><div className="field"><label htmlFor={`meal-${meal}`}>Meal</label><select id={`meal-${meal}`} name="meal" defaultValue={meal}><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option></select></div><div className="field"><label htmlFor={`qty-${meal}`}>Servings</label><input id={`qty-${meal}`} name="quantity" type="number" min="0.25" max="20" step="0.25" defaultValue="1" /></div><div className="form-actions" style={{ alignSelf: "end" }}><SubmitButton>Add food</SubmitButton><ResultMessage state={state} /></div></form>;
}

export function CustomFoodForm() {
  const [state, action] = useActionState(addCustomFood, initial);
  return <form action={action}><div className="form-grid"><div className="field"><label htmlFor="custom-name">Food or recipe name</label><input id="custom-name" name="name" placeholder="Homemade chicken biryani" required /></div><div className="field"><label htmlFor="custom-serving">Serving description</label><input id="custom-serving" name="servingLabel" placeholder="1 bowl (250 g)" required /></div><div className="field"><label htmlFor="custom-grams">Serving weight (g)</label><input id="custom-grams" name="servingGrams" type="number" min="1" max="5000" defaultValue="150" required /></div><div className="field"><label htmlFor="custom-meal">Meal</label><select id="custom-meal" name="meal" defaultValue="lunch"><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snack">Snack</option></select></div>{([["calories","Calories (kcal)"],["proteinG","Protein (g)"],["carbsG","Carbs (g)"],["fatG","Fat (g)"],["fiberG","Fibre (g)"],["sugarG","Sugar (g)"],["sodiumMg","Sodium (mg)"]] as const).map(([key,label])=><div className="field" key={key}><label htmlFor={`custom-${key}`}>{label}</label><input id={`custom-${key}`} name={key} type="number" min="0" step="0.1" defaultValue="0" /></div>)}<div className="field"><label htmlFor="custom-quantity">Servings to log</label><input id="custom-quantity" name="quantity" type="number" min="0.25" max="20" step="0.25" defaultValue="1" /></div></div><p className="field-help" style={{ marginTop: 9 }}>Values are saved as your estimate. Check package labels or a reliable food source; home-cooked portions vary.</p><div className="form-actions"><SubmitButton>Save and log food</SubmitButton><ResultMessage state={state} /></div></form>;
}

export function HealthMetricForm({ date }: { date: string }) {
  const [state, action] = useActionState(logHealthMetric, initial);
  return <form action={action} className="form-grid"><input type="hidden" name="date" value={date} /><div className="field"><label htmlFor="metric">Measurement</label><select id="metric" name="metric"><option value="steps">Steps</option><option value="resting_hr">Resting heart rate (bpm)</option><option value="weight_kg">Weight (kg)</option><option value="distance_km">Distance (km)</option><option value="active_calories">Active calories (kcal)</option><option value="spo2">SpO₂ (%)</option></select></div><div className="field"><label htmlFor="metric-value">Value</label><input id="metric-value" name="value" type="number" min="0.01" step="any" placeholder="Enter your measurement" required /></div><div className="form-actions"><SubmitButton>Save measurement</SubmitButton><ResultMessage state={state} /></div></form>;
}

export function SleepForm({ date }: { date: string }) {
  const [state, action] = useActionState(logSleep, initial);
  return <form action={action}><input type="hidden" name="date" value={date} /><div className="form-grid"><div className="field"><label htmlFor="bedtime">Bedtime</label><input id="bedtime" name="bedtime" type="time" defaultValue="22:45" required /></div><div className="field"><label htmlFor="wakeTime">Wake time</label><input id="wakeTime" name="wakeTime" type="time" defaultValue="06:30" required /></div><div className="field"><label htmlFor="quality">How rested did you feel?</label><select id="quality" name="quality" defaultValue="3"><option value="1">1 — Very poor</option><option value="2">2 — Poor</option><option value="3">3 — Okay</option><option value="4">4 — Good</option><option value="5">5 — Great</option></select></div><div className="field"><label htmlFor="deepMin">Deep sleep (minutes, optional)</label><input id="deepMin" name="deepMin" type="number" min="0" max="1000" placeholder="Leave blank if unknown" /></div><div className="field"><label htmlFor="remMin">REM sleep (minutes, optional)</label><input id="remMin" name="remMin" type="number" min="0" max="1000" placeholder="Leave blank if unknown" /></div><div className="field"><label htmlFor="awakeMin">Awake (minutes, optional)</label><input id="awakeMin" name="awakeMin" type="number" min="0" max="1000" placeholder="Leave blank if unknown" /></div><div className="field" style={{ gridColumn: "1/-1" }}><label htmlFor="sleep-notes">Notes (optional)</label><textarea id="sleep-notes" name="notes" maxLength={300} placeholder="Anything that affected your rest?" /></div></div><div className="form-actions"><SubmitButton>Save sleep</SubmitButton><ResultMessage state={state} /></div></form>;
}
