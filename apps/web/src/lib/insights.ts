import type { DailyMetrics, Insight, MacroTotals, Profile } from "./types";
import { clamp, round } from "./utils";
import type { NutritionTargets } from "./nutrition";

export interface ReadinessInput {
  profile: Pick<Profile, "sleepTargetMin" | "stepGoal" | "waterTargetMl">;
  today: DailyMetrics;
  baselineDays: DailyMetrics[];
  sleepQuality: number | null;
}

export interface ReadinessOutput {
  score: number | null;
  label: string;
  components: Array<{
    key: string;
    label: string;
    score: number | null;
    weight: number;
    detail: string;
  }>;
  availableComponents: number;
}

function average(nums: number[]): number | null {
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export function computeReadiness(input: ReadinessInput): ReadinessOutput {
  const { profile, today, baselineDays, sleepQuality } = input;
  const components: ReadinessOutput["components"] = [];

  if (today.sleepMinutes > 0 && profile.sleepTargetMin > 0) {
    const ratio = today.sleepMinutes / profile.sleepTargetMin;
    const score = clamp(ratio * 100);
    components.push({
      key: "sleep",
      label: "Sleep duration",
      score: round(score),
      weight: 0.25,
      detail: `${Math.floor(today.sleepMinutes / 60)}h ${today.sleepMinutes % 60}m vs ${Math.floor(profile.sleepTargetMin / 60)}h ${profile.sleepTargetMin % 60}m target`,
    });
  } else {
    components.push({ key: "sleep", label: "Sleep duration", score: null, weight: 0.25, detail: "No sleep logged today" });
  }

  if (sleepQuality && sleepQuality > 0) {
    components.push({
      key: "quality",
      label: "Sleep quality",
      score: clamp(sleepQuality * 20),
      weight: 0.1,
      detail: `${sleepQuality} of 5 self-rated`,
    });
  } else {
    components.push({ key: "quality", label: "Sleep quality", score: null, weight: 0.1, detail: "Not rated yet" });
  }

  const priorRhr = baselineDays.map((d) => d.restingHr).filter((v): v is number => typeof v === "number" && v > 0);
  const baseline = average(priorRhr);
  if (today.restingHr && baseline && priorRhr.length >= 3) {
    const delta = today.restingHr - baseline;
    const score = clamp(100 - Math.max(0, delta) * 8 + Math.min(2, Math.max(0, -delta)) * 2, 40, 100);
    components.push({
      key: "rhr",
      label: "Resting heart rate",
      score: round(score),
      weight: 0.2,
      detail: `${Math.round(today.restingHr)} bpm vs ${Math.round(baseline)} bpm personal baseline`,
    });
  } else {
    components.push({
      key: "rhr",
      label: "Resting heart rate",
      score: null,
      weight: 0.2,
      detail: priorRhr.length < 3 ? "Needs at least 3 earlier days" : "No resting heart rate today",
    });
  }

  if (today.steps > 0 && profile.stepGoal > 0) {
    components.push({
      key: "activity",
      label: "Daily activity",
      score: clamp(Math.round((today.steps / profile.stepGoal) * 100)),
      weight: 0.25,
      detail: `${today.steps.toLocaleString("en-IN")} of ${profile.stepGoal.toLocaleString("en-IN")} steps`,
    });
  } else {
    components.push({ key: "activity", label: "Daily activity", score: null, weight: 0.25, detail: "No steps logged today" });
  }

  if (today.waterMl > 0 && profile.waterTargetMl > 0) {
    components.push({
      key: "hydration",
      label: "Hydration",
      score: clamp(Math.round((today.waterMl / profile.waterTargetMl) * 100)),
      weight: 0.15,
      detail: `${today.waterMl.toLocaleString("en-IN")} of ${profile.waterTargetMl.toLocaleString("en-IN")} ml`,
    });
  } else {
    components.push({ key: "hydration", label: "Hydration", score: null, weight: 0.15, detail: "No water logged today" });
  }

  const available = components.filter((c) => c.score !== null);
  if (available.length < 3) {
    return { score: null, label: "More data needed", components, availableComponents: available.length };
  }
  const totalWeight = available.reduce((a, c) => a + c.weight, 0);
  const weighted = available.reduce((a, c) => a + (c.score as number) * c.weight, 0) / totalWeight;
  const score = round(clamp(weighted));
  const label = score >= 80 ? "Primed" : score >= 65 ? "Balanced" : score >= 50 ? "Take it steady" : "Recover";
  return { score, label, components, availableComponents: available.length };
}

export interface InsightInput {
  profile: Pick<Profile, "stepGoal" | "sleepTargetMin" | "waterTargetMl">;
  today: DailyMetrics;
  previous7: DailyMetrics[];
  nutrition: MacroTotals;
  targets: NutritionTargets;
  workoutsThisWeek: number;
  workoutsPreviousWeek: number;
}

export function buildInsights(input: InsightInput): Insight[] {
  const { profile, today, previous7, nutrition, targets, workoutsThisWeek, workoutsPreviousWeek } = input;
  const insights: Insight[] = [];

  const priorSteps = previous7.filter((d) => d.steps > 0).map((d) => d.steps);
  const avgSteps = average(priorSteps);
  if (today.steps > 0 && avgSteps && priorSteps.length >= 3) {
    const diff = (today.steps - avgSteps) / avgSteps;
    if (diff >= 0.1) {
      insights.push({
        id: "steps-up",
        tone: "positive",
        title: "Activity is running above your recent average",
        body: `You have ${today.steps.toLocaleString("en-IN")} steps today — ${Math.round(diff * 100)}% above your 7-day average of ${Math.round(avgSteps).toLocaleString("en-IN")}.`,
        href: "/activity",
      });
    } else if (diff <= -0.15) {
      insights.push({
        id: "steps-down",
        tone: "attention",
        title: "Today's step count is below your recent rhythm",
        body: `${today.steps.toLocaleString("en-IN")} steps so far vs a 7-day average of ${Math.round(avgSteps).toLocaleString("en-IN")}. A short 10-minute walk can close part of the gap.`,
        href: "/activity",
      });
    }
  }

  if (today.sleepMinutes > 0) {
    const diff = today.sleepMinutes - profile.sleepTargetMin;
    if (diff >= 0) {
      insights.push({
        id: "sleep-met",
        tone: "positive",
        title: "Sleep met your target",
        body: `You slept ${Math.floor(today.sleepMinutes / 60)}h ${today.sleepMinutes % 60}m — ${Math.floor(diff / 60)}h ${diff % 60}m at or above your target.`,
        href: "/sleep",
      });
    } else if (Math.abs(diff) >= 30) {
      insights.push({
        id: "sleep-short",
        tone: "attention",
        title: "Sleep is below your target",
        body: `Last night's sleep was ${Math.floor(today.sleepMinutes / 60)}h ${today.sleepMinutes % 60}m, ${Math.abs(diff)} minutes under your ${profile.sleepTargetMin}-minute target.`,
        href: "/sleep",
      });
    }
  }

  if (nutrition.mealCount > 0 && targets.proteinG > 0) {
    const remaining = Math.round(targets.proteinG - nutrition.proteinG);
    if (remaining > targets.proteinG * 0.2) {
      insights.push({
        id: "protein-gap",
        tone: "attention",
        title: `${remaining} g protein still to go`,
        body: `You have logged ${Math.round(nutrition.proteinG)} g against a ${Math.round(targets.proteinG)} g target. A protein-rich snack or meal can help close the gap.`,
        href: "/nutrition",
      });
    } else {
      insights.push({
        id: "protein-ok",
        tone: "positive",
        title: "Protein target is in reach",
        body: `Logged protein is ${Math.round(nutrition.proteinG)} g against a ${Math.round(targets.proteinG)} g target.`,
        href: "/nutrition",
      });
    }
  }

  if (today.waterMl > 0 && profile.waterTargetMl > 0) {
    const remaining = profile.waterTargetMl - today.waterMl;
    if (remaining > 500) {
      insights.push({
        id: "water-gap",
        tone: "attention",
        title: `${remaining.toLocaleString("en-IN")} ml left to your water target`,
        body: `You have logged ${today.waterMl.toLocaleString("en-IN")} ml today. Keep sipping steadily rather than catching up all at once.`,
        href: "/nutrition",
      });
    } else if (remaining <= 0) {
      insights.push({
        id: "water-met",
        tone: "positive",
        title: "Hydration target reached",
        body: `${today.waterMl.toLocaleString("en-IN")} ml logged against a ${profile.waterTargetMl.toLocaleString("en-IN")} ml goal.`,
        href: "/nutrition",
      });
    }
  }

  if (workoutsThisWeek + workoutsPreviousWeek > 0) {
    if (workoutsThisWeek > workoutsPreviousWeek) {
      insights.push({
        id: "workouts-up",
        tone: "positive",
        title: "Workout consistency is improving",
        body: `${workoutsThisWeek} workout${workoutsThisWeek === 1 ? "" : "s"} logged in the last 7 days, compared with ${workoutsPreviousWeek} in the 7 days before.`,
        href: "/workouts",
      });
    } else if (workoutsThisWeek < workoutsPreviousWeek) {
      insights.push({
        id: "workouts-down",
        tone: "neutral",
        title: "Workout frequency dipped this week",
        body: `${workoutsThisWeek} session${workoutsThisWeek === 1 ? "" : "s"} in the last 7 days vs ${workoutsPreviousWeek} in the previous 7 days. Choose a short mobility or walking session if time is tight.`,
        href: "/workouts",
      });
    }
  }

  return insights.slice(0, 4);
}
