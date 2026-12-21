import "server-only";
import { getDb } from "./db";
import { EXERCISE_LIBRARY, type WorkoutPlanInput } from "./fitness";
import { buildInsights, computeReadiness } from "./insights";
import { computeNutritionTargets, emptyNutrition, suggestMeals, sumNutrition, type MealSuggestion, type NutritionTargets } from "./nutrition";
import type {
  CoachMessage,
  DailyMetrics,
  FoodItem,
  FoodLogEntry,
  Goal,
  HabitWithStatus,
  HeartRateSample,
  Insight,
  MacroTotals,
  MealType,
  MetricSource,
  Profile,
  SleepEntry,
  WorkoutSession,
} from "./types";
import { dateRange, round, shiftDate, todayStr } from "./utils";

type Row = Record<string, unknown>;

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : v == null ? fallback : String(v);
}
function num(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
function nnum(v: unknown): number | null {
  if (v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function getProfile(): Profile | null {
  const row = getDb().prepare("SELECT * FROM profile WHERE id = 1").get() as Row | undefined;
  if (!row) return null;
  return {
    id: 1,
    name: str(row.name, "Friend"),
    age: num(row.age),
    sex: str(row.sex, "unspecified") as Profile["sex"],
    heightCm: num(row.height_cm),
    weightKg: num(row.weight_kg),
    targetWeightKg: nnum(row.target_weight_kg),
    fitnessGoal: str(row.fitness_goal),
    activityLevel: str(row.activity_level),
    dietaryPreference: str(row.dietary_preference),
    allergies: str(row.allergies),
    equipment: str(row.equipment),
    workoutMinutes: num(row.workout_minutes, 30),
    sleepTargetMin: num(row.sleep_target_min, 450),
    waterTargetMl: num(row.water_target_ml, 2000),
    stepGoal: num(row.step_goal, 8000),
    calorieTarget: nnum(row.calorie_target),
    proteinTargetG: num(row.protein_target_g, 60),
    timezone: str(row.timezone, "Asia/Kolkata"),
    mode: str(row.mode, "personal") === "demo" ? "demo" : "personal",
    onboarded: num(row.onboarded) === 1,
    updatedAt: str(row.updated_at),
  };
}

function combineSources(sources: string[]): MetricSource | "mixed" | "none" {
  const clean = [...new Set(sources.filter(Boolean))];
  if (clean.length === 0) return "none";
  if (clean.length === 1) return clean[0] as MetricSource;
  const nonDemo = clean.filter((s) => s !== "demo");
  if (nonDemo.length === 1 && clean.includes("demo")) return "mixed";
  return nonDemo.length === 1 ? (nonDemo[0] as MetricSource) : "mixed";
}

export function getDailyMetrics(date: string): DailyMetrics {
  const db = getDb();
  const records = db
    .prepare("SELECT type, value, unit, source, recorded_at FROM health_records WHERE date = ? ORDER BY recorded_at ASC")
    .all(date) as Row[];
  const byType = (type: string) => records.filter((r) => r.type === type);
  const sum = (type: string) => byType(type).reduce((a, r) => a + num(r.value), 0);
  const latest = (type: string): number | null => {
    const rows = byType(type);
    if (!rows.length) return null;
    return num(rows[rows.length - 1].value);
  };
  const sourcesFor = (type: string) => byType(type).map((r) => str(r.source));

  const sleepRow = db.prepare("SELECT * FROM sleep_sessions WHERE date = ? ORDER BY rowid DESC LIMIT 1").get(date) as Row | undefined;
  const waterRows = db.prepare("SELECT amount_ml, source FROM water_logs WHERE date = ?").all(date) as Row[];
  const workoutRows = db.prepare("SELECT duration_min, source FROM workout_sessions WHERE date = ? AND completed = 1").all(date) as Row[];

  const heartRate: HeartRateSample[] = byType("heart_rate").map((r) => ({
    time: str(r.recorded_at).slice(11, 16) || "—",
    bpm: Math.round(num(r.value)),
  }));

  return {
    date,
    steps: Math.round(sum("steps")),
    distanceKm: round(sum("distance_km"), 2),
    activeCalories: Math.round(sum("active_calories")),
    restingHr: latest("resting_hr") !== null ? Math.round(latest("resting_hr") as number) : (sleepRow ? null : null),
    sleepMinutes: sleepRow ? num(sleepRow.duration_min) : 0,
    deepMin: sleepRow ? num(sleepRow.deep_min) : 0,
    remMin: sleepRow ? num(sleepRow.rem_min) : 0,
    lightMin: sleepRow ? num(sleepRow.light_min) : 0,
    awakeMin: sleepRow ? num(sleepRow.awake_min) : 0,
    waterMl: waterRows.reduce((a, r) => a + num(r.amount_ml), 0),
    workoutMinutes: workoutRows.reduce((a, r) => a + num(r.duration_min), 0),
    weightKg: latest("weight_kg"),
    spo2: latest("spo2"),
    heartRate,
    sources: {
      steps: combineSources(sourcesFor("steps")),
      distanceKm: combineSources(sourcesFor("distance_km")),
      activeCalories: combineSources(sourcesFor("active_calories")),
      restingHr: combineSources(sourcesFor("resting_hr")),
      sleepMinutes: combineSources(sleepRow ? [str(sleepRow.source)] : []),
      waterMl: combineSources(waterRows.map((r) => str(r.source))),
      workoutMinutes: combineSources(workoutRows.map((r) => str(r.source))),
      weightKg: combineSources(sourcesFor("weight_kg")),
    },
  };
}

export function getSeries(endDate: string, days: number): DailyMetrics[] {
  return dateRange(endDate, days).map((d) => getDailyMetrics(d));
}

export function getSleepEntry(date: string): SleepEntry | null {
  const row = getDb().prepare("SELECT * FROM sleep_sessions WHERE date = ? ORDER BY rowid DESC LIMIT 1").get(date) as Row | undefined;
  if (!row) return null;
  return mapSleep(row);
}

function mapSleep(row: Row): SleepEntry {
  return {
    id: str(row.id),
    date: str(row.date),
    bedtime: str(row.bedtime),
    wakeTime: str(row.wake_time),
    durationMin: num(row.duration_min),
    deepMin: num(row.deep_min),
    remMin: num(row.rem_min),
    lightMin: num(row.light_min),
    awakeMin: num(row.awake_min),
    quality: num(row.quality, 3),
    notes: str(row.notes),
    source: str(row.source, "manual") as MetricSource,
    isDemo: num(row.is_demo) === 1,
  };
}

export function getSleepEntries(days = 14, today = todayStr()): SleepEntry[] {
  const start = shiftDate(today, -(days - 1));
  const rows = getDb().prepare("SELECT * FROM sleep_sessions WHERE date BETWEEN ? AND ? ORDER BY date ASC").all(start, today) as Row[];
  return rows.map(mapSleep);
}

export function getMeals(date: string): Record<MealType, FoodLogEntry[]> {
  const rows = getDb().prepare("SELECT * FROM food_logs WHERE date = ? ORDER BY created_at ASC, rowid ASC").all(date) as Row[];
  const grouped: Record<MealType, FoodLogEntry[]> = { breakfast: [], lunch: [], dinner: [], snack: [] };
  for (const row of rows) {
    const meal = str(row.meal) as MealType;
    grouped[meal].push({
      id: str(row.id),
      date: str(row.date),
      meal,
      foodId: row.food_id ? str(row.food_id) : null,
      foodName: str(row.food_name),
      quantity: num(row.quantity, 1),
      servingLabel: str(row.serving_label),
      grams: num(row.grams),
      calories: num(row.calories),
      proteinG: num(row.protein_g),
      carbsG: num(row.carbs_g),
      fatG: num(row.fat_g),
      fiberG: num(row.fiber_g),
      sugarG: num(row.sugar_g),
      sodiumMg: num(row.sodium_mg),
      source: str(row.source, "manual") as MetricSource,
      isDemo: num(row.is_demo) === 1,
      createdAt: str(row.created_at),
    });
  }
  return grouped;
}

export function getNutritionTotals(date: string): MacroTotals {
  const entries = Object.values(getMeals(date)).flat();
  return sumNutrition(entries);
}

function mapFood(row: Row): FoodItem {
  return {
    id: str(row.id),
    name: str(row.name),
    category: str(row.category),
    region: str(row.region),
    servingLabel: str(row.serving_label),
    servingGrams: num(row.serving_grams),
    calories: num(row.calories),
    proteinG: num(row.protein_g),
    carbsG: num(row.carbs_g),
    fatG: num(row.fat_g),
    fiberG: num(row.fiber_g),
    sugarG: num(row.sugar_g),
    sodiumMg: num(row.sodium_mg),
    source: str(row.source),
    isCustom: num(row.is_custom) === 1,
  };
}

export function getFoodCatalog(query = ""): FoodItem[] {
  const db = getDb();
  const q = query.trim();
  const rows = q
    ? (db
        .prepare(
          `SELECT * FROM food_catalog WHERE name LIKE ? OR category LIKE ? OR region LIKE ? ORDER BY is_custom DESC, name ASC LIMIT 80`,
        )
        .all(`%${q}%`, `%${q}%`, `%${q}%`) as Row[])
    : (db.prepare("SELECT * FROM food_catalog ORDER BY is_custom DESC, category ASC, name ASC LIMIT 300").all() as Row[]);
  return rows.map(mapFood);
}

export function getHabitsWithStatus(today = todayStr()): HabitWithStatus[] {
  const db = getDb();
  const habits = db.prepare("SELECT * FROM habits ORDER BY rowid ASC").all() as Row[];
  const last7Start = shiftDate(today, -6);
  const logs = db.prepare("SELECT habit_id, date FROM habit_logs WHERE completed = 1 AND date BETWEEN ? AND ?").all(shiftDate(today, -60), today) as Row[];
  const byHabit = new Map<string, Set<string>>();
  for (const l of logs) {
    const id = str(l.habit_id);
    if (!byHabit.has(id)) byHabit.set(id, new Set());
    byHabit.get(id)!.add(str(l.date));
  }
  return habits.map((h) => {
    const id = str(h.id);
    const dates = byHabit.get(id) ?? new Set<string>();
    const completedToday = dates.has(today);
    let cursor = completedToday ? today : shiftDate(today, -1);
    let streak = 0;
    while (dates.has(cursor) && streak < 365) {
      streak += 1;
      cursor = shiftDate(cursor, -1);
    }
    let week = 0;
    for (const d of dateRange(today, 7)) if (d >= last7Start && dates.has(d)) week += 1;
    return {
      id,
      title: str(h.title),
      emoji: str(h.emoji, "✅"),
      targetPerWeek: num(h.target_per_week, 5),
      color: str(h.color, "emerald"),
      createdAt: str(h.created_at),
      completedToday,
      completedThisWeek: week,
      streak,
    };
  });
}

export function getWorkouts(limit = 30): WorkoutSession[] {
  const rows = getDb().prepare("SELECT * FROM workout_sessions ORDER BY date DESC, created_at DESC LIMIT ?").all(limit) as Row[];
  return rows.map((row) => {
    let exercises: WorkoutSession["exercises"] = [];
    try {
      exercises = JSON.parse(str(row.exercises_json, "[]")) as WorkoutSession["exercises"];
    } catch {
      exercises = [];
    }
    return {
      id: str(row.id),
      date: str(row.date),
      name: str(row.name),
      category: str(row.category),
      durationMin: num(row.duration_min),
      calories: num(row.calories),
      exercises,
      completed: num(row.completed) === 1,
      source: str(row.source, "manual") as MetricSource,
      isDemo: num(row.is_demo) === 1,
      createdAt: str(row.created_at),
    };
  });
}

export function countWorkoutsBetween(start: string, end: string): number {
  const row = getDb().prepare("SELECT COUNT(*) AS c FROM workout_sessions WHERE completed = 1 AND date BETWEEN ? AND ?").get(start, end) as Row;
  return num(row?.c);
}

export function getGoals(): Goal[] {
  const rows = getDb().prepare("SELECT * FROM goals ORDER BY CASE status WHEN 'active' THEN 0 WHEN 'completed' THEN 1 ELSE 2 END, created_at ASC").all() as Row[];
  return rows.map((row) => ({
    id: str(row.id),
    title: str(row.title),
    category: str(row.category),
    targetValue: num(row.target_value),
    currentValue: num(row.current_value),
    unit: str(row.unit),
    deadline: row.deadline ? str(row.deadline) : null,
    status: str(row.status, "active") as Goal["status"],
    createdAt: str(row.created_at),
  }));
}

export function getAiMessages(limit = 50): CoachMessage[] {
  const rows = getDb().prepare("SELECT * FROM ai_messages ORDER BY rowid DESC LIMIT ?").all(limit) as Row[];
  return rows
    .reverse()
    .map((row) => ({
      id: str(row.id),
      role: str(row.role) === "user" ? "user" : "assistant",
      content: str(row.content),
      model: row.model ? str(row.model) : null,
      createdAt: str(row.created_at),
    }));
}

export function getHealthRecordSummary(): Array<{ type: string; count: number; earliest: string; latest: string; sources: string; lastSourceLabel: string }> {
  const rows = getDb()
    .prepare(
      `SELECT type, COUNT(*) AS count, MIN(date) AS earliest, MAX(date) AS latest,
        GROUP_CONCAT(DISTINCT source_label) AS sources
       FROM health_records GROUP BY type ORDER BY type ASC`,
    )
    .all() as Row[];
  return rows.map((r) => ({
    type: str(r.type),
    count: num(r.count),
    earliest: str(r.earliest),
    latest: str(r.latest),
    sources: str(r.sources),
    lastSourceLabel: str(r.sources).split(",")[0] ?? "Unknown",
  }));
}

export function getWeightHistory(limit = 60): Array<{ date: string; weightKg: number; source: MetricSource }> {
  const rows = getDb()
    .prepare("SELECT date, value, source FROM health_records WHERE type = 'weight_kg' ORDER BY recorded_at ASC, rowid ASC LIMIT ?")
    .all(limit) as Row[];
  return rows.map((r) => ({ date: str(r.date), weightKg: num(r.value), source: str(r.source, "manual") as MetricSource }));
}

export function getNutritionTargets(): NutritionTargets {
  const profile = getProfile();
  return computeNutritionTargets(profile ?? { calorieTarget: null, proteinTargetG: 0, waterTargetMl: 2000 });
}

export function getHabitCompletionRate(today = todayStr(), days = 7): number {
  const habits = getHabitsWithStatus(today);
  if (!habits.length) return 0;
  const row = getDb().prepare("SELECT COUNT(*) AS c FROM habit_logs WHERE completed = 1 AND date BETWEEN ? AND ?").get(shiftDate(today, -(days - 1)), today) as Row;
  return Math.min(100, Math.round((num(row.c) / (habits.length * days)) * 100));
}

export interface SyncStatus {
  mode: "demo" | "personal";
  label: string;
  detail: string;
  lastRecordAt: string | null;
  recordCount: number;
  bySource: Array<{ source: string; count: number }>;
}

export function getSyncStatus(): SyncStatus {
  const profile = getProfile();
  const db = getDb();
  const bySource = (db.prepare("SELECT source, COUNT(*) AS count FROM health_records GROUP BY source ORDER BY count DESC").all() as Row[]).map((r) => ({
    source: str(r.source),
    count: num(r.count),
  }));
  const last = db.prepare("SELECT MAX(recorded_at) AS last FROM health_records").get() as Row;
  const count = db.prepare("SELECT COUNT(*) AS c FROM health_records").get() as Row;
  const mode = profile?.mode ?? "personal";
  const hasHealthConnect = bySource.some((s) => s.source === "health_connect");
  return {
    mode,
    label: mode === "demo" ? "Demo workspace" : hasHealthConnect ? "Local + Health Connect" : "Local workspace",
    detail:
      mode === "demo"
        ? "Sample data — not from a real wearable"
        : hasHealthConnect
          ? "Health Connect records imported on this device"
          : "No wearable connected — manual logs are saved locally",
    lastRecordAt: last?.last ? str(last.last) : null,
    recordCount: num(count?.c),
    bySource,
  };
}

export function getDashboardData(today = todayStr()) {
  const db = getDb();
  const profile = getProfile();
  if (!profile) throw new Error("Profile not initialised");
  const targets = computeNutritionTargets(profile);
  const todayMetrics = getDailyMetrics(today);
  const previous7 = getSeries(shiftDate(today, -1), 7);
  const baseline14 = getSeries(shiftDate(today, -1), 14);
  // Exactly seven calendar days, including today (not seven days plus today).
  const series7 = getSeries(today, 7);
  const series14 = [...getSeries(shiftDate(today, -13), 13), todayMetrics];
  const nutrition = getNutritionTotals(today);
  const meals = getMeals(today);
  const sleep = getSleepEntry(today);
  const habits = getHabitsWithStatus(today);
  const readiness = computeReadiness({ profile, today: todayMetrics, baselineDays: baseline14, sleepQuality: sleep?.quality ?? null });
  const workoutsThisWeek = countWorkoutsBetween(shiftDate(today, -6), today);
  const workoutsPreviousWeek = countWorkoutsBetween(shiftDate(today, -13), shiftDate(today, -7));
  const insights = buildInsights({ profile, today: todayMetrics, previous7, nutrition, targets, workoutsThisWeek, workoutsPreviousWeek });
  const sync = getSyncStatus();
  const series30 = getSeries(today, 30);
  const goalRow = db.prepare("SELECT current_value FROM goals WHERE id = 'goal-weight'").get() as Row | undefined;

  return {
    profile,
    targets,
    today,
    todayMetrics,
    previous7,
    series7,
    series14,
    series30,
    nutrition,
    meals,
    sleep,
    habits,
    readiness,
    insights,
    sync,
    workoutsThisWeek,
    workoutsPreviousWeek,
    goalWeight: goalRow ? num(goalRow.current_value) : profile.weightKg,
  };
}

export type DashboardData = ReturnType<typeof getDashboardData>;

export interface CoachContext {
  profile: Profile;
  today: string;
  todayMetrics: DailyMetrics;
  previous7: DailyMetrics[];
  targets: NutritionTargets;
  nutrition: MacroTotals;
  meals: Record<MealType, FoodLogEntry[]>;
  catalog: FoodItem[];
  workouts: WorkoutSession[];
  workoutsThisWeek: number;
  workoutsPreviousWeek: number;
  habits: HabitWithStatus[];
  goals: Goal[];
  readiness: ReturnType<typeof computeReadiness>;
  insights: Insight[];
  weightHistory: Array<{ date: string; weightKg: number }>;
}

export function getCoachContext(today = todayStr()): CoachContext {
  const profile = getProfile();
  if (!profile) throw new Error("Profile not initialised");
  const todayMetrics = getDailyMetrics(today);
  const previous7 = getSeries(shiftDate(today, -1), 7);
  const baseline14 = getSeries(shiftDate(today, -1), 14);
  const targets = computeNutritionTargets(profile);
  const nutrition = getNutritionTotals(today);
  const sleep = getSleepEntry(today);
  const workoutsThisWeek = countWorkoutsBetween(shiftDate(today, -6), today);
  const workoutsPreviousWeek = countWorkoutsBetween(shiftDate(today, -13), shiftDate(today, -7));
  return {
    profile,
    today,
    todayMetrics,
    previous7,
    targets,
    nutrition,
    meals: getMeals(today),
    catalog: getFoodCatalog(""),
    workouts: getWorkouts(12),
    workoutsThisWeek,
    workoutsPreviousWeek,
    habits: getHabitsWithStatus(today),
    goals: getGoals(),
    readiness: computeReadiness({ profile, today: todayMetrics, baselineDays: baseline14, sleepQuality: sleep?.quality ?? null }),
    insights: buildInsights({ profile, today: todayMetrics, previous7, nutrition, targets, workoutsThisWeek, workoutsPreviousWeek }),
    weightHistory: getWeightHistory(),
  };
}

export function getWorkoutPlanInput(today = todayStr()): WorkoutPlanInput {
  const profile = getProfile();
  if (!profile) throw new Error("Profile not initialised");
  return { profile, recentSessions: getWorkouts(20), today };
}

export function getCoachMealSuggestions(ctx: CoachContext): MealSuggestion[] {
  return suggestMeals(ctx.profile, ctx.catalog, ctx.targets, ctx.nutrition);
}

export function getExerciseLibrary() {
  return EXERCISE_LIBRARY;
}

export function getEmptyNutrition() {
  return emptyNutrition();
}
