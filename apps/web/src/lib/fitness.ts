import type { Profile, WorkoutExercise, WorkoutPlan, WorkoutSession } from "./types";

interface ExerciseTemplate {
  name: string;
  category: "strength" | "cardio" | "mobility" | "core" | "walk";
  equipment: string[];
  target: string;
  instructions: string;
  intensity: 1 | 2 | 3;
}

export const EXERCISE_LIBRARY: ExerciseTemplate[] = [
  { name: "Bodyweight Squat", category: "strength", equipment: [], target: "Quads, glutes, core", instructions: "Stand with feet shoulder-width apart. Sit your hips back and down, keep your chest tall, then drive through your whole foot to stand.", intensity: 2 },
  { name: "Incline Push-up", category: "strength", equipment: [], target: "Chest, shoulders, triceps", instructions: "Place hands on a sturdy table or wall. Keep a straight line from head to heels and lower your chest with control.", intensity: 2 },
  { name: "Reverse Lunge", category: "strength", equipment: [], target: "Quads, glutes, balance", instructions: "Step back into a lunge until both knees form about 90 degrees. Push through the front foot to return. Hold a wall if needed.", intensity: 2 },
  { name: "Glute Bridge", category: "strength", equipment: [], target: "Glutes, hamstrings, core", instructions: "Lie on your back with knees bent. Squeeze your glutes to lift your hips, pause, then lower slowly.", intensity: 1 },
  { name: "Plank", category: "core", equipment: [], target: "Core, shoulders", instructions: "Rest on forearms and toes with elbows under shoulders. Squeeze glutes and keep your hips level. Stop if your lower back sags.", intensity: 2 },
  { name: "Dead Bug", category: "core", equipment: [], target: "Deep core, coordination", instructions: "Lie on your back with arms up and knees over hips. Slowly lower the opposite arm and leg while keeping your lower back gently pressed to the floor.", intensity: 1 },
  { name: "Dumbbell Goblet Squat", category: "strength", equipment: ["dumbbell"], target: "Quads, glutes, core", instructions: "Hold one dumbbell at your chest. Squat down between your knees with a tall chest, then stand tall.", intensity: 3 },
  { name: "Dumbbell Bench Press", category: "strength", equipment: ["dumbbell", "bench"], target: "Chest, shoulders, triceps", instructions: "Lie on a flat bench holding dumbbells at chest height. Press up until arms are extended, then lower with control.", intensity: 3 },
  { name: "One-arm Dumbbell Row", category: "strength", equipment: ["dumbbell"], target: "Back, biceps", instructions: "Support one hand on a bench or chair. Pull the dumbbell toward your hip, keeping your back flat and elbow close to your side.", intensity: 2 },
  { name: "Dumbbell Romanian Deadlift", category: "strength", equipment: ["dumbbell"], target: "Hamstrings, glutes, back", instructions: "Hold dumbbells in front of your thighs with soft knees. Hinge at the hips, pushing hips back until you feel a hamstring stretch, then stand.", intensity: 3 },
  { name: "Resistance Band Row", category: "strength", equipment: ["resistance band"], target: "Upper back, biceps", instructions: "Anchor the band at chest height. Pull handles toward your ribs, squeeze shoulder blades, then return slowly.", intensity: 2 },
  { name: "Banded Pull-apart", category: "strength", equipment: ["resistance band"], target: "Upper back, shoulders", instructions: "Hold a light band at shoulder height with straight arms. Pull your hands apart until the band touches your chest, then return slowly.", intensity: 1 },
  { name: "Brisk Walk", category: "walk", equipment: [], target: "Heart health, aerobic base", instructions: "Walk at a pace where you can talk in short sentences but not sing. Keep a tall posture and let your arms swing naturally.", intensity: 1 },
  { name: "Easy Run", category: "cardio", equipment: [], target: "Aerobic fitness", instructions: "Run at a conversational pace. Start with 5 minutes of brisk walking and keep the effort easy enough to finish the whole session.", intensity: 2 },
  { name: "March in Place", category: "cardio", equipment: [], target: "Warm-up, light cardio", instructions: "Stand tall and march with relaxed arms. Lift knees comfortably and gradually increase your pace.", intensity: 1 },
  { name: "Cat–Cow", category: "mobility", equipment: [], target: "Spine mobility", instructions: "On hands and knees, alternate gently rounding and arching your spine with your breath.", intensity: 1 },
  { name: "Hip Flexor Stretch", category: "mobility", equipment: [], target: "Hips", instructions: "In a half-kneeling position, tuck your pelvis and shift gently forward until you feel a stretch at the front of the hip. Keep it mild.", intensity: 1 },
  { name: "Downward Dog", category: "mobility", equipment: [], target: "Hamstrings, calves, shoulders", instructions: "From hands and knees, lift hips up and back into an inverted V. Bend knees slightly if needed and lengthen your spine.", intensity: 1 },
  { name: "Child's Pose", category: "mobility", equipment: [], target: "Back, hips, relaxation", instructions: "Kneel and sit back toward your heels. Reach arms forward and rest your forehead down while breathing slowly.", intensity: 1 },
  { name: "Bird Dog", category: "core", equipment: [], target: "Core stability, balance", instructions: "From hands and knees, extend the opposite arm and leg without letting your hips rotate. Pause, then switch sides.", intensity: 1 },
];

function parseEquipment(raw: string): Set<string> {
  const s = raw.toLowerCase();
  const out = new Set<string>();
  if (/bodyweight|none|no equipment/.test(s)) out.add("bodyweight");
  if (/dumbbell|weights|gym|all/.test(s)) out.add("dumbbell");
  if (/band/.test(s)) out.add("resistance band");
  if (/bench/.test(s)) out.add("bench");
  if (/mat|yoga|gym|all/.test(s)) out.add("mat");
  if (/gym|all|full/.test(s)) {
    out.add("dumbbell"); out.add("resistance band"); out.add("bench"); out.add("mat");
  }
  if (out.size === 0) out.add("bodyweight");
  return out;
}

export function canUseExercise(template: ExerciseTemplate, equipment: Set<string>): boolean {
  return template.equipment.every((e) => equipment.has(e));
}

export function estimateCalories(minutes: number, intensity: number): number {
  return Math.round(minutes * (4 + intensity * 1.1));
}

export interface WorkoutPlanInput {
  profile: Pick<Profile, "fitnessGoal" | "activityLevel" | "equipment" | "workoutMinutes">;
  recentSessions: Pick<WorkoutSession, "date" | "durationMin" | "category">[];
  today: string;
  seed?: number;
}

function isWithinDays(date: string, today: string, days: number): boolean {
  const a = new Date(`${date}T12:00:00`).getTime();
  const b = new Date(`${today}T12:00:00`).getTime();
  const diff = Math.floor((b - a) / 86400000);
  return diff >= 0 && diff < days;
}

export function generateWorkoutPlan(input: WorkoutPlanInput): WorkoutPlan {
  const { profile, recentSessions, today } = input;
  const equipment = parseEquipment(profile.equipment);
  const goal = profile.fitnessGoal.toLowerCase();
  const levelText = profile.activityLevel.toLowerCase();
  const level = /very|athlete/.test(levelText) ? "Advanced" : /lightly|beginner/.test(levelText) ? "Beginner" : "Intermediate";
  const minutes = Math.max(15, Math.min(90, profile.workoutMinutes || 30));
  const recent7 = recentSessions.filter((s) => isWithinDays(s.date, today, 7));
  const loadMinutes = recent7.reduce((a, s) => a + s.durationMin, 0);
  const recoveryDay = recent7.length >= 5 || loadMinutes > 320;

  const goalWantsStrength = /strength|muscle|build|tone/.test(goal);
  const goalWantsWeight = /weight|fat|lean|loss/.test(goal);
  const goalWantsEndurance = /endurance|stamina|run|cardio|marathon/.test(goal);

  let category: string;
  let title: string;
  let pool: ExerciseTemplate[];
  if (recoveryDay) {
    category = "Mobility & Recovery";
    title = "Active Recovery & Mobility Flow";
    pool = EXERCISE_LIBRARY.filter((e) => ["mobility", "walk", "core"].includes(e.category) && canUseExercise(e, equipment));
  } else if (goalWantsEndurance) {
    category = "Cardio";
    title = "Aerobic Base Session";
    pool = EXERCISE_LIBRARY.filter((e) => ["walk", "cardio", "core", "mobility"].includes(e.category) && canUseExercise(e, equipment));
  } else if (goalWantsWeight && !goalWantsStrength) {
    category = "Fat Loss & Conditioning";
    title = "Full-body Strength + Walk";
    pool = EXERCISE_LIBRARY.filter((e) => ["strength", "core", "walk"].includes(e.category) && e.intensity <= 2 && canUseExercise(e, equipment));
  } else {
    category = "Strength";
    title = "Full-body Strength Foundation";
    pool = EXERCISE_LIBRARY.filter((e) => ["strength", "core"].includes(e.category) && canUseExercise(e, equipment));
  }

  const exerciseSlots = recoveryDay ? Math.min(5, Math.max(3, Math.floor(minutes / 7))) : Math.min(6, Math.max(3, Math.floor((minutes - 8) / 8)));
  const seed = input.seed ?? new Date(`${today}T12:00:00`).getDate();
  // Keep compound movements first, then rotate accessories by day so the plan varies.
  const priority = pool.filter((e) => e.category === "strength" || e.intensity >= 2).sort((a, b) => b.intensity - a.intensity);
  const rest = pool.filter((e) => !priority.includes(e)).sort((a, b) => a.name.localeCompare(b.name));
  const rotatedRest = rest.length ? [...rest.slice(seed % rest.length), ...rest.slice(0, seed % rest.length)] : [];
  const selected = [...priority, ...rotatedRest].slice(0, exerciseSlots);

  const sets = recoveryDay ? 1 : level === "Beginner" ? 2 : 3;
  const exercises: WorkoutExercise[] = selected.map((e) => {
    let reps = "8–12 reps";
    if (e.category === "walk") reps = `${Math.max(10, Math.round(minutes * 0.35))} min`;
    else if (e.category === "cardio") reps = `${Math.max(5, Math.round((minutes - 10) / 5))} × 2 min easy`;
    else if (e.category === "mobility") reps = "45–60 sec";
    else if (e.category === "core") reps = e.name === "Plank" ? "25–40 sec" : "8 reps per side";
    if (level === "Beginner" && e.category === "strength") reps = "6–10 reps";
    return {
      name: e.name,
      sets: e.category === "mobility" || e.category === "walk" || e.category === "cardio" ? 1 : sets,
      reps,
      restSec: recoveryDay ? 20 : e.intensity === 3 ? 90 : e.category === "core" ? 45 : 60,
      target: e.target,
      instructions: e.instructions,
    };
  });

  const warmup = ["3 min easy march in place", "10 arm circles each direction", "8 slow bodyweight squats"];
  const cooldown = ["2 min slow breathing", "Hip flexor stretch — 30 sec each side", "Child's pose — 45 sec"];

  const rationale = [
    `Built for your goal: ${profile.fitnessGoal}.`,
    `${minutes} minutes using available equipment: ${profile.equipment || "bodyweight"}.`,
  ];
  if (recoveryDay) {
    rationale.push(`You logged ${recent7.length} workouts (${loadMinutes} min) in the last 7 days, so today is intentionally lighter.`);
  } else {
    rationale.push(`${recent7.length} workout${recent7.length === 1 ? "" : "s"} logged in the last 7 days — this session fits your current load.`);
  }
  rationale.push("Start with a load that lets you finish every rep with good form. This is a general fitness suggestion, not medical advice.");

  return {
    id: `plan-${today}-${category.toLowerCase().replace(/[^a-z]+/g, "-")}`,
    title,
    category,
    level,
    durationMin: minutes,
    estimatedCalories: estimateCalories(minutes, selected.reduce((a, e) => a + e.intensity, 0) / Math.max(1, selected.length)),
    focus: selected[0]?.target.split(",").slice(0, 2).join(" & ") || "Full body",
    warmup,
    exercises,
    cooldown,
    rationale,
  };
}
