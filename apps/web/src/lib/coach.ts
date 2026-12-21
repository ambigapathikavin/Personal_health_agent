import type { CoachContext } from "./data";
import { generateWorkoutPlan } from "./fitness";
import { suggestMeals } from "./nutrition";
import type { DailyMetrics } from "./types";
import { formatMinutes, round } from "./utils";

function avg(nums: number[]): number {
  if (!nums.length) return 0;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}
function stepsDays(days: DailyMetrics[]): DailyMetrics[] {
  return days.filter((d) => d.steps > 0);
}
function sleepDays(days: DailyMetrics[]): DailyMetrics[] {
  return days.filter((d) => d.sleepMinutes > 0);
}
function list(items: string[]): string {
  return items.map((i) => `• ${i}`).join("\n");
}
function dataNote(ctx: CoachContext): string {
  return ctx.profile.mode === "demo"
    ? "_Using the demo workspace — sample data, not a real wearable._"
    : "_Using your logged records on this device. No wearable data is assumed._";
}
function sourceLine(ctx: CoachContext): string {
  const s = ctx.todayMetrics.sources;
  const labels = [
    `steps: ${s.steps}`,
    `sleep: ${s.sleepMinutes}`,
    `water: ${s.waterMl}`,
    `workouts: ${s.workoutMinutes}`,
  ];
  return `Data sources today — ${labels.join(", ")}.`;
}

function urgentAnswer(): string {
  return "Some of what you described could need urgent medical attention. I can’t assess emergencies or diagnose. Please contact your local emergency number or a qualified clinician now, and don’t wait for an app response. If you are with someone, tell them how you feel.";
}

function medAnswer(): string {
  return "I can’t diagnose conditions, interpret watch readings as a diagnosis, or recommend medicines or doses. Please discuss symptoms, medication changes or worrying readings with a qualified clinician. I can still help you summarise your logged activity, sleep and meals for that conversation.";
}

function activityAnswer(ctx: CoachContext): string {
  const t = ctx.todayMetrics;
  const priorAvg = avg(stepsDays(ctx.previous7).map((d) => d.steps));
  const pct = priorAvg > 0 ? Math.round(((t.steps - priorAvg) / priorAvg) * 100) : null;
  const lines: string[] = [];
  if (t.steps > 0) {
    lines.push(`Today: **${t.steps.toLocaleString("en-IN")} steps** (${Math.round((t.steps / ctx.profile.stepGoal) * 100)}% of your ${ctx.profile.stepGoal.toLocaleString("en-IN")} goal), ${t.distanceKm.toFixed(2)} km and about ${t.activeCalories} active kcal.`);
    if (pct !== null) lines.push(`Compared with your previous 7-day average of ${Math.round(priorAvg).toLocaleString("en-IN")} steps, today is ${pct >= 0 ? "+" : ""}${pct}%.`);
    lines.push(`${ctx.todayMetrics.workoutMinutes > 0 ? `You also logged ${ctx.todayMetrics.workoutMinutes} workout minutes today.` : "No workout is logged yet today."}`);
  } else {
    lines.push("No steps are logged for today in this workspace yet, so I can’t say how active you’ve been. You can add an activity record or connect Health Connect when it is available.");
  }
  lines.push(`Last 7 days: ${ctx.workoutsThisWeek} workout${ctx.workoutsThisWeek === 1 ? "" : "s"} logged.`);
  return lines.join("\n");
}

function sleepAnswer(ctx: CoachContext): string {
  const t = ctx.todayMetrics;
  const nights = sleepDays(ctx.previous7);
  const last7 = [...nights, ...(t.sleepMinutes > 0 ? [t] : [])].slice(-7);
  const lines: string[] = [];
  if (t.sleepMinutes > 0) {
    const diff = t.sleepMinutes - ctx.profile.sleepTargetMin;
    lines.push(`Last night: **${formatMinutes(t.sleepMinutes)}** of sleep${ctx.todayMetrics.deepMin + ctx.todayMetrics.remMin > 0 ? ` (deep ${t.deepMin}m, REM ${t.remMin}m, light ${t.lightMin}m, awake ${t.awakeMin}m)` : ""}. That is ${Math.abs(diff)} minutes ${diff >= 0 ? "above" : "below"} your ${formatMinutes(ctx.profile.sleepTargetMin)} target.`);
  } else {
    lines.push("No sleep is logged for last night yet, so I can’t assess it.");
  }
  if (last7.length > 0) {
    const values = last7.map((d) => d.sleepMinutes);
    const mean = avg(values);
    const spread = Math.max(...values) - Math.min(...values);
    lines.push(`Across the last ${last7.length} logged night${last7.length === 1 ? "" : "s"}, average sleep is **${formatMinutes(mean)}** with a ${spread}-minute range between the shortest and longest night. ${spread <= 45 ? "That is fairly consistent." : spread <= 90 ? "There is moderate night-to-night variation." : "Bed and wake times vary quite a bit, which can make energy levels less predictable."}`);
  } else {
    lines.push("There are no earlier sleep logs to compare against yet.");
  }
  lines.push("For a steadier rhythm, pick a realistic wind-down time and keep your wake time within about 30 minutes each day. A personal sleep signal is not a medical assessment.");
  return lines.join("\n");
}

function proteinAnswer(ctx: CoachContext): string {
  const n = ctx.nutrition;
  const target = ctx.targets.proteinG;
  if (n.mealCount === 0) {
    return "No meals are logged today yet, so I can’t tell whether you’ve had enough protein. Once you log food, I’ll compare your total with your protein target.";
  }
  const remaining = Math.max(0, round(target - n.proteinG));
  const lines = [
    `Today you have logged **${round(n.proteinG)} g protein** against a personal target of ${round(target)} g, across ${n.mealCount} food item${n.mealCount === 1 ? "" : "s"}.`,
    `Calories: ${Math.round(n.calories)} kcal${ctx.targets.calories ? ` of ${ctx.targets.calories} kcal` : ""}. Carbs ${round(n.carbsG)} g, fat ${round(n.fatG)} g, fibre ${round(n.fiberG)} g.`,
  ];
  if (remaining > 0) {
    lines.push(`That leaves **${remaining} g protein** to reach today’s target. A protein-rich snack such as curd, paneer, eggs, roasted chana or a glass of milk can help depending on your preferences.`);
    const suggestions = suggestMeals(ctx.profile, ctx.catalog, ctx.targets, n).filter((s) => s.meal === "Dinner");
    if (suggestions[0]) lines.push(`A dinner option from your food catalog: **${suggestions[0].title}** (~${suggestions[0].proteinG} g protein, ${suggestions[0].calories} kcal). ${suggestions[0].reason}`);
  } else {
    lines.push("You have reached today’s protein target based on what is logged.");
  }
  return lines.join("\n");
}

function mealAnswer(ctx: CoachContext): string {
  const n = ctx.nutrition;
  const suggestions = suggestMeals(ctx.profile, ctx.catalog, ctx.targets, n);
  const lines: string[] = [];
  if (n.mealCount > 0) {
    lines.push(`So far today: **${Math.round(n.calories)} kcal** and **${round(n.proteinG)} g protein** across ${n.mealCount} item${n.mealCount === 1 ? "" : "s"}.${ctx.targets.calories ? ` That leaves about ${Math.max(0, ctx.targets.calories - Math.round(n.calories))} kcal against your ${ctx.targets.calories} kcal target.` : ""}`);
  } else {
    lines.push("Nothing is logged yet today, so these are general meal ideas for your profile and food preferences.");
  }
  if (suggestions.length === 0) {
    lines.push("I couldn’t find a suitable meal in your local food catalog after filtering for your preferences and allergies. Try adding a custom food or relaxing a filter in Settings.");
  } else {
    lines.push("Meal ideas from your local food catalog (estimates):");
    for (const s of suggestions) {
      lines.push(`\n**${s.meal}: ${s.title}** — ~${s.calories} kcal, ${s.proteinG} g protein\n${s.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}\n${s.reason}`);
    }
  }
  lines.push("\nThese are general ideas, not a prescribed diet. Adjust portions to your hunger and preferences.");
  return lines.join("\n");
}

function workoutAnswer(ctx: CoachContext): string {
  const plan = generateWorkoutPlan({ profile: ctx.profile, recentSessions: ctx.workouts, today: ctx.today });
  const lines = [
    `Suggested for today: **${plan.title}** (${plan.durationMin} min, ${plan.category}, ${plan.level}).`,
    `Estimated burn ~${plan.estimatedCalories} kcal — treat that as a rough estimate, not a measurement.`,
    "",
    "Warm-up:",
    list(plan.warmup),
    "",
    "Main session:",
    list(plan.exercises.map((e) => `${e.name} — ${e.sets} × ${e.reps}, rest ${e.restSec}s`)),
    "",
    "Cool-down:",
    list(plan.cooldown),
    "",
    `Why this plan: ${plan.rationale.join(" ")}`,
  ];
  return lines.join("\n");
}

function heartRateAnswer(ctx: CoachContext): string {
  const t = ctx.todayMetrics;
  const baseline = avg(ctx.previous7.map((d) => d.restingHr).filter((v): v is number => typeof v === "number"));
  const lines: string[] = [];
  if (t.restingHr) {
    lines.push(`Today’s resting heart rate is **${t.restingHr} bpm**${baseline > 0 ? ` compared with a recent logged baseline of about ${Math.round(baseline)} bpm` : ""}.`);
    if (baseline > 0 && t.restingHr >= baseline + 8) lines.push("That is noticeably above your own recent baseline. Sleep, stress, illness, caffeine or hard training can all affect heart rate. If it stays unusually high or you feel unwell, speak with a clinician.");
    else lines.push("Small day-to-day changes are common. A single smartwatch reading is not a diagnosis.");
  } else {
    lines.push("No resting heart rate is logged for today.");
  }
  if (t.heartRate.length > 0) {
    const bpms = t.heartRate.map((h) => h.bpm);
    lines.push(`Logged heart-rate samples today: ${t.heartRate.map((h) => `${h.bpm} bpm at ${h.time}`).join(", ")} (range ${Math.min(...bpms)}–${Math.max(...bpms)} bpm).`);
  }
  return lines.join("\n");
}

function weekComparison(ctx: CoachContext): string {
  const thisWeek = [...ctx.previous7.slice(1), ctx.todayMetrics];
  const lastWeek = ctx.previous7;
  const stepStats = (days: DailyMetrics[]) => {
    const valid = stepsDays(days);
    return { days: valid.length, mean: avg(valid.map((d) => d.steps)), total: valid.reduce((a, d) => a + d.steps, 0) };
  };
  const sleepStats = (days: DailyMetrics[]) => {
    const valid = sleepDays(days);
    return { days: valid.length, mean: avg(valid.map((d) => d.sleepMinutes)) };
  };
  const s1 = stepStats(thisWeek);
  const s0 = stepStats(lastWeek);
  const z1 = sleepStats(thisWeek);
  const z0 = sleepStats(lastWeek);
  const lines: string[] = ["**This week vs the previous 7 days**", ""];
  if (s1.days && s0.days) {
    const diff = Math.round(((s1.mean - s0.mean) / s0.mean) * 100);
    lines.push(`• Steps: average ${Math.round(s1.mean).toLocaleString("en-IN")}/day over ${s1.days} logged day${s1.days === 1 ? "" : "s"}, vs ${Math.round(s0.mean).toLocaleString("en-IN")}/day over ${s0.days} days (${diff >= 0 ? "+" : ""}${diff}%).`);
  } else {
    lines.push("• Steps: not enough logged days in both weeks for a fair comparison.");
  }
  if (z1.days && z0.days) {
    lines.push(`• Sleep: average ${formatMinutes(z1.mean)}/night over ${z1.days} logged night${z1.days === 1 ? "" : "s"}, vs ${formatMinutes(z0.mean)}/night over ${z0.days} nights (${Math.round(z1.mean - z0.mean)} min ${z1.mean >= z0.mean ? "more" : "less"}).`);
  } else {
    lines.push("• Sleep: not enough logged nights in both weeks for a fair comparison.");
  }
  lines.push(`• Workouts: ${ctx.workoutsThisWeek} in the last 7 days vs ${ctx.workoutsPreviousWeek} in the previous 7 days.`);
  lines.push(`• Habits: ${ctx.habits.length ? Math.round(avg(ctx.habits.map((h) => Math.min(100, (h.completedThisWeek / 7) * 100)))) + "% average completion over the last 7 days." : "No habits set up yet."}`);
  const stepDiff = s1.mean - s0.mean;
  if (s1.days >= 3 && s0.days >= 3 && Math.abs(stepDiff) > 300) {
    lines.push(`\n${stepDiff < 0 ? "Activity was lower this week" : "Activity was higher this week"} by about ${Math.abs(Math.round(stepDiff)).toLocaleString("en-IN")} steps/day on average. The logs show the change, but they can’t tell us why — sleep, schedule, weather, soreness and tracking gaps are all possibilities worth checking against your week.`);
  }
  return lines.join("\n");
}

function reportAnswer(ctx: CoachContext): string {
  const thisWeek = [...ctx.previous7.slice(1), ctx.todayMetrics];
  const steps = stepsDays(thisWeek);
  const sleeps = sleepDays(thisWeek);
  const latestWeight = ctx.weightHistory[ctx.weightHistory.length - 1];
  const lines = [
    `**Weekly health report — ${ctx.today}**`,
    "",
    `**Activity:** ${steps.length} day${steps.length === 1 ? "" : "s"} with step data, averaging ${steps.length ? Math.round(avg(steps.map((d) => d.steps))).toLocaleString("en-IN") : 0} steps/day against a ${ctx.profile.stepGoal.toLocaleString("en-IN")} goal. ${ctx.workoutsThisWeek} workout${ctx.workoutsThisWeek === 1 ? "" : "s"} logged (${formatMinutes(thisWeek.reduce((a, d) => a + d.workoutMinutes, 0))}).`,
    `**Sleep:** ${sleeps.length} night${sleeps.length === 1 ? "" : "s"} logged, averaging ${formatMinutes(avg(sleeps.map((d) => d.sleepMinutes)))} against a ${formatMinutes(ctx.profile.sleepTargetMin)} target.`,
    `**Nutrition (today):** ${Math.round(ctx.nutrition.calories)} kcal and ${round(ctx.nutrition.proteinG)} g protein logged${ctx.nutrition.mealCount === 0 ? " — no meals logged today." : "."}`,
    `**Hydration (today):** ${ctx.todayMetrics.waterMl.toLocaleString("en-IN")} ml of ${ctx.profile.waterTargetMl.toLocaleString("en-IN")} ml target.`,
    `**Readiness signal:** ${ctx.readiness.score !== null ? `${ctx.readiness.score}/100 (${ctx.readiness.label}) based on ${ctx.readiness.availableComponents} contributors` : ctx.readiness.label + " — not enough data for a score"}.`,
    latestWeight ? `**Weight:** latest logged ${latestWeight.weightKg} kg${ctx.profile.targetWeightKg ? `, target ${ctx.profile.targetWeightKg} kg` : ""}.` : "**Weight:** not logged yet.",
    "",
    "**Habits:**",
    list(ctx.habits.map((h) => `${h.emoji} ${h.title}: ${h.completedThisWeek}/7 days, current streak ${h.streak}`)),
    "",
    "**Focus for next week:**",
    list(ctx.insights.length ? ctx.insights.map((i) => `${i.title} — ${i.body}`) : ["Keep logging consistently; insights appear once there is enough data to compare."]),
    "",
    dataNote(ctx),
  ];
  return lines.join("\n");
}

function whyLowerAnswer(ctx: CoachContext): string {
  const thisWeek = [...ctx.previous7.slice(1), ctx.todayMetrics];
  const s1 = avg(stepsDays(thisWeek).map((d) => d.steps));
  const s0 = avg(stepsDays(ctx.previous7).map((d) => d.steps));
  if (!s1 || !s0) return "There aren’t enough logged step days in both the current and previous 7-day windows to compare reliably. Keep logging and ask again once there are at least three active days in each.";
  if (s1 >= s0) {
    return `Your logged activity is not lower this week: the current 7-day average is ${Math.round(s1).toLocaleString("en-IN")} steps/day vs ${Math.round(s0).toLocaleString("en-IN")} in the previous 7 days.`;
  }
  return [
    `Your current 7-day average is ${Math.round(s1).toLocaleString("en-IN")} steps/day, about ${Math.round(s0 - s1).toLocaleString("en-IN")} lower than the previous 7 days (${Math.round(s0).toLocaleString("en-IN")}).`,
    `The records can show what changed, but not why. Useful things to check in your own week:`,
    list([
      `Logged active days: ${stepsDays(thisWeek).length} now vs ${stepsDays(ctx.previous7).length} before — missing logs can look like lower activity.`,
      `Workouts logged: ${ctx.workoutsThisWeek} now vs ${ctx.workoutsPreviousWeek} before.`,
      `Sleep average: ${formatMinutes(avg(sleepDays(thisWeek).map((d) => d.sleepMinutes)))} now vs ${formatMinutes(avg(sleepDays(ctx.previous7).map((d) => d.sleepMinutes)))} before — low sleep can make movement feel harder.`,
      `Recent readiness contributors: ${ctx.readiness.components.filter((c) => c.score !== null).map((c) => `${c.label} ${c.score}`).join(", ") || "not enough data"}.`,
    ]),
    "If fatigue, pain or breathlessness is making activity harder, speak with a qualified clinician rather than pushing through.",
  ].join("\n");
}

function readinessAnswer(ctx: CoachContext): string {
  const r = ctx.readiness;
  if (r.score === null) return `A readiness signal needs at least three contributors today; only ${r.availableComponents} are available. ${r.components.map((c) => `${c.label}: ${c.detail}`).join("; ")}.`;
  return [
    `Your personal readiness signal today is **${r.score}/100 (${r.label})**.`,
    "Contributors:",
    list(r.components.map((c) => `${c.label}: ${c.score !== null ? c.score : "unavailable"} — ${c.detail}`)),
    "This is a transparent lifestyle summary built from your tracked sleep, activity, hydration and heart-rate baseline — not a medical measurement or diagnosis.",
  ].join("\n");
}

function weeklyPlanAnswer(ctx: CoachContext): string {
  const meals = suggestMeals(ctx.profile, ctx.catalog, ctx.targets, ctx.nutrition);
  const plan = generateWorkoutPlan({ profile: ctx.profile, recentSessions: ctx.workouts, today: ctx.today });
  return [
    "**A simple weekly plan based on your logs**",
    "",
    "**Movement**",
    `• Today: ${plan.title} (${plan.durationMin} min).`,
    "• Aim for two strength sessions, one easier walk or cardio session, and one mobility day — spacing them across the week.",
    "• Keep one full rest or easy-walk day, especially if sleep is short or soreness is high.",
    "",
    "**Meals**",
    ...meals.map((m) => `• ${m.meal}: ${m.title} (~${m.proteinG} g protein, ${m.calories} kcal)`),
    "• Repeat meals you enjoy and prep components rather than following a rigid menu. Adjust portions to hunger.",
    "",
    "**Sleep and hydration**",
    `• Wind-down alarm 45 minutes before bed; consistent wake time within 30 minutes. Target ${formatMinutes(ctx.profile.sleepTargetMin)}.`,
    `• Spread ${ctx.profile.waterTargetMl.toLocaleString("en-IN")} ml across the day with meals and workouts.`,
    "",
    "This is a general planning aid, not a prescribed diet or medical programme.",
  ].join("\n");
}

function defaultAnswer(ctx: CoachContext): string {
  const t = ctx.todayMetrics;
  const parts: string[] = [];
  parts.push(`Here’s your snapshot for today, ${ctx.profile.name}:`);
  parts.push(
    list(
      [
        t.steps > 0 ? `${t.steps.toLocaleString("en-IN")} steps (${Math.round((t.steps / ctx.profile.stepGoal) * 100)}% of goal)` : "No steps logged yet",
        t.sleepMinutes > 0 ? `${formatMinutes(t.sleepMinutes)} sleep (${ctx.todayMetrics.deepMin + ctx.todayMetrics.remMin > 0 ? `deep ${t.deepMin}m, REM ${t.remMin}m` : "stages not logged"})` : "No sleep logged yet",
        ctx.nutrition.mealCount > 0 ? `${Math.round(ctx.nutrition.calories)} kcal and ${round(ctx.nutrition.proteinG)} g protein logged` : "No meals logged yet",
        `${t.waterMl.toLocaleString("en-IN")} ml water`,
        ctx.readiness.score !== null ? `Readiness signal ${ctx.readiness.score}/100 (${ctx.readiness.label})` : "Readiness signal needs more data",
      ],
    ),
  );
  parts.push("\nYou can ask me things like: “How was my sleep this week?”, “Am I eating enough protein?”, “Suggest today’s workout”, “What should I eat for dinner?”, “Compare this week with last week”, or “Generate my weekly health report”.");
  return parts.join("\n");
}

export function generateCoachReply(question: string, ctx: CoachContext): string {
  const q = question.toLowerCase().trim();
  const isDemo = ctx.profile.mode === "demo";
  const prefix = isDemo ? "_Demo workspace: sample data, not from a real wearable._\n\n" : "";

  if (/(chest pain|can't breathe|cannot breathe|difficulty breathing|faint|passed out|suicid|self[- ]?harm|severe bleeding|stroke|numbness on one side)/.test(q)) {
    return urgentAnswer();
  }
  if (/(diagnos|medicine|medication|tablet|dose|dosage|prescri|antibiotic|insulin|cure)/.test(q)) {
    return medAnswer();
  }

  let body: string;
  if (/(weekly report|health report|generate.*report|full report|summary of my week)/.test(q)) body = reportAnswer(ctx);
  else if (/(compare|vs last week|versus last week|this week.*last week|last week.*this week)/.test(q)) body = weekComparison(ctx);
  else if (/(why.*(lower|less|down|drop|decrease).*(activity|steps|active|walk)|activity lower|steps.*lower)/.test(q)) body = whyLowerAnswer(ctx);
  else if (/(weekly plan|week plan|plan my week|meal plan|weekly meal)/.test(q)) body = weeklyPlanAnswer(ctx);
  else if (/(sleep|snooze|bedtime|wake up|tired|rested)/.test(q)) body = sleepAnswer(ctx);
  else if (/(protein|am i eating|nutrition|calorie|carbs|fat|diet|food diary|food log)/.test(q) && !/(what should i eat|what to eat|dinner|breakfast|lunch|meal idea|suggest.*meal|hungry)/.test(q)) body = proteinAnswer(ctx);
  else if (/(what should i eat|what to eat|dinner|breakfast|lunch|meal idea|suggest.*(meal|food)|hungry|eat tonight|eat today)/.test(q)) body = mealAnswer(ctx);
  else if (/(workout|exercise|train|gym|run|stretch|mobility|squat|plan.*today)/.test(q)) body = workoutAnswer(ctx);
  else if (/(heart rate|pulse|bpm|resting hr)/.test(q)) body = heartRateAnswer(ctx);
  else if (/(readiness|recovery|ready|energy|score)/.test(q)) body = readinessAnswer(ctx);
  else if (/(step|activity|active|walk|move|exercise minutes)/.test(q)) body = activityAnswer(ctx);
  else body = defaultAnswer(ctx);

  const footer = body === urgentAnswer() || body === medAnswer() ? "" : `\n\n---\n${sourceLine(ctx)}`;
  return `${prefix}${body}${footer}`;
}
