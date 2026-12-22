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
import {
  loadHostedFoodCatalog,
  loadHostedProfile,
  loadHostedWorkspaceRows,
  usesHostedDatabase,
} from "./supabase/repository";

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

export async function loadProfile(): Promise<Profile | null> {
  return usesHostedDatabase() ? loadHostedProfile() : getProfile();
}

export async function loadFoodCatalog(query = ""): Promise<FoodItem[]> {
  return usesHostedDatabase() ? loadHostedFoodCatalog(query) : getFoodCatalog(query);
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

function hostedNumber(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function hostedString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function dateInZone(value: unknown, timezone: string): string {
  if (typeof value !== "string" || !value) return "";
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(value));
  } catch {
    return value.slice(0, 10);
  }
}

function hostedSource(value: unknown): MetricSource {
  return value === "demo" || value === "health_connect" || value === "import" ? value : "manual";
}

function emptyHostedMetrics(date: string): DailyMetrics {
  return {
    date,
    steps: 0,
    distanceKm: 0,
    activeCalories: 0,
    restingHr: null,
    sleepMinutes: 0,
    deepMin: 0,
    remMin: 0,
    lightMin: 0,
    awakeMin: 0,
    waterMl: 0,
    workoutMinutes: 0,
    weightKg: null,
    spo2: null,
    heartRate: [],
    sources: {
      steps: "none",
      distanceKm: "none",
      activeCalories: "none",
      restingHr: "none",
      sleepMinutes: "none",
      waterMl: "none",
      workoutMinutes: "none",
      weightKg: "none",
    },
  };
}

function hostedMetricsForDate(
  date: string,
  timezone: string,
  rows: Awaited<ReturnType<typeof loadHostedWorkspaceRows>>,
): DailyMetrics {
  const metrics = emptyHostedMetrics(date);
  const records = rows.healthRecords.filter((row) => dateInZone(row.start_time, timezone) === date);
  const heartRates = rows.heartRateRecords.filter((row) => dateInZone(row.record_time, timezone) === date);
  const forType = (type: string) => records.filter((row) => row.record_type === type);
  const latest = (type: string): number | null => {
    const matching = forType(type);
    const row = matching.at(-1);
    return row ? hostedNumber(row.value) : null;
  };
  const sum = (type: string) => forType(type).reduce((total, row) => total + hostedNumber(row.value), 0);
  const sources = (type: string) => [...new Set(forType(type).map((row) => hostedSource(row.source)))];
  const combine = (values: MetricSource[]): MetricSource | "mixed" | "none" => {
    const unique = [...new Set(values)];
    return unique.length === 0 ? "none" : unique.length === 1 ? unique[0] : "mixed";
  };
  const sleepRows = rows.sleepRecords.filter((row) => dateInZone(row.end_time, timezone) === date);
  const sleep = sleepRows.at(-1);
  const sleepMetadata =
    sleep?.metadata && typeof sleep.metadata === "object"
      ? (sleep.metadata as Record<string, unknown>)
      : {};
  const waterRows = rows.waterLogs.filter((row) => row.local_date === date);
  const workoutRows = rows.workouts.filter((row) => dateInZone(row.started_at ?? row.created_at, timezone) === date && row.completed === true);

  metrics.steps = Math.round(sum("steps"));
  metrics.distanceKm = round(sum("distance_km"), 2);
  metrics.activeCalories = Math.round(sum("active_calories"));
  metrics.restingHr = latest("resting_hr");
  metrics.spo2 = latest("spo2");
  metrics.weightKg = latest("weight_kg");
  metrics.heartRate = [
    ...heartRates.map((row) => ({
      time: hostedString(row.record_time).slice(11, 16) || "—",
      bpm: Math.round(hostedNumber(row.beats_per_minute)),
    })),
    ...forType("heart_rate").map((row) => ({
      time: hostedString(row.start_time).slice(11, 16) || "—",
      bpm: Math.round(hostedNumber(row.value)),
    })),
  ].sort((a, b) => a.time.localeCompare(b.time));
  metrics.sleepMinutes = sleep
    ? Math.max(
        0,
        Math.round((new Date(hostedString(sleep.end_time)).getTime() - new Date(hostedString(sleep.start_time)).getTime()) / 60_000),
      )
    : 0;
  metrics.deepMin = hostedNumber(sleepMetadata.deepMin);
  metrics.remMin = hostedNumber(sleepMetadata.remMin);
  metrics.lightMin = hostedNumber(sleepMetadata.lightMin);
  metrics.awakeMin = hostedNumber(sleepMetadata.awakeMin);
  metrics.waterMl = waterRows.reduce((total, row) => total + hostedNumber(row.amount_ml), 0);
  metrics.workoutMinutes = workoutRows.reduce((total, row) => total + hostedNumber(row.duration_min), 0);
  metrics.sources = {
    steps: combine(sources("steps")),
    distanceKm: combine(sources("distance_km")),
    activeCalories: combine(sources("active_calories")),
    restingHr: combine(sources("resting_hr")),
    sleepMinutes: sleep ? hostedSource(sleep.source) : "none",
    waterMl: combine(waterRows.map((row) => hostedSource(row.source))),
    workoutMinutes: combine(workoutRows.map((row) => hostedSource(row.source))),
    weightKg: combine(sources("weight_kg")),
  };
  return metrics;
}

export async function loadDashboardData(today = todayStr()): Promise<DashboardData> {
  if (!usesHostedDatabase()) return getDashboardData(today);
  const profile = await loadHostedProfile();
  if (!profile) throw new Error("Profile not initialised");
  const rows = await loadHostedWorkspaceRows(today, 30);
  const metricsFor = (date: string) => hostedMetricsForDate(date, profile.timezone, rows);
  const todayMetrics = metricsFor(today);
  const series30 = dateRange(today, 30).map(metricsFor);
  const series14 = dateRange(today, 14).map(metricsFor);
  const series7 = dateRange(today, 7).map(metricsFor);
  const previous7 = dateRange(shiftDate(today, -1), 7).map(metricsFor);
  const baseline14 = dateRange(shiftDate(today, -1), 14).map(metricsFor);
  const diaryRows = rows.foodDiary.filter((row) => row.local_date === today);
  const meals: Record<MealType, FoodLogEntry[]> = { breakfast: [], lunch: [], dinner: [], snack: [] };
  for (const row of diaryRows) {
    const meal = hostedString(row.meal_type) as MealType;
    if (!(meal in meals)) continue;
    meals[meal].push({
      id: hostedString(row.id),
      date: hostedString(row.local_date),
      meal,
      foodId: row.food_item_id ? hostedString(row.food_item_id) : null,
      foodName: hostedString(row.food_name),
      quantity: hostedNumber(row.quantity, 1),
      servingLabel: hostedString(row.serving_label),
      grams: hostedNumber(row.serving_grams) * hostedNumber(row.quantity, 1),
      calories: hostedNumber(row.calories_kcal),
      proteinG: hostedNumber(row.protein_g),
      carbsG: hostedNumber(row.carbohydrates_g),
      fatG: hostedNumber(row.fat_g),
      fiberG: hostedNumber(row.fibre_g),
      sugarG: hostedNumber(row.sugar_g),
      sodiumMg: hostedNumber(row.sodium_mg),
      source: hostedSource(row.source),
      isDemo: row.is_demo === true,
      createdAt: hostedString(row.logged_at),
    });
  }
  const nutrition = sumNutrition(Object.values(meals).flat());
  const sleepRows = rows.sleepRecords.filter((row) => dateInZone(row.end_time, profile.timezone) === today);
  const sleepRow = sleepRows.at(-1);
  const sleepMetadata =
    sleepRow?.metadata && typeof sleepRow.metadata === "object"
      ? (sleepRow.metadata as Record<string, unknown>)
      : {};
  const sleep: SleepEntry | null = sleepRow
    ? {
        id: hostedString(sleepRow.id),
        date: today,
        bedtime: hostedString(sleepRow.start_time),
        wakeTime: hostedString(sleepRow.end_time),
        durationMin: todayMetrics.sleepMinutes,
        deepMin: hostedNumber(sleepMetadata.deepMin),
        remMin: hostedNumber(sleepMetadata.remMin),
        lightMin: hostedNumber(sleepMetadata.lightMin),
        awakeMin: hostedNumber(sleepMetadata.awakeMin),
        quality: hostedNumber(sleepMetadata.quality, 3),
        notes: hostedString(sleepRow.notes),
        source: hostedSource(sleepRow.source),
        isDemo: false,
      }
    : null;
  const habits: HabitWithStatus[] = rows.habits.map((row, index) => {
    const id = hostedString(row.id);
    const dates = new Set(
      rows.habitLogs
        .filter((log) => log.habit_id === id && log.completed === true)
        .map((log) => hostedString(log.local_date)),
    );
    let cursor = dates.has(today) ? today : shiftDate(today, -1);
    let streak = 0;
    while (dates.has(cursor) && streak < 365) {
      streak += 1;
      cursor = shiftDate(cursor, -1);
    }
    return {
      id,
      title: hostedString(row.title),
      emoji: hostedString(row.emoji, "✅"),
      targetPerWeek: hostedNumber(row.target_per_week, 5),
      color: ["emerald", "violet", "cyan", "amber", "indigo", "rose"][index % 6],
      createdAt: hostedString(row.created_at),
      completedToday: dates.has(today),
      completedThisWeek: dateRange(today, 7).filter((date) => dates.has(date)).length,
      streak,
    };
  });
  const goals: Goal[] = rows.goals.map((row) => ({
    id: hostedString(row.id),
    title: hostedString(row.title),
    category: hostedString(row.category),
    targetValue: hostedNumber(row.target_value),
    currentValue: hostedNumber(row.current_value),
    unit: hostedString(row.unit),
    deadline: typeof row.deadline === "string" ? row.deadline : null,
    status: hostedString(row.status, "active") as Goal["status"],
    createdAt: hostedString(row.created_at),
  }));
  const targets = computeNutritionTargets(profile);
  const workoutsThisWeek = rows.workouts.filter(
    (row) => row.completed === true && dateInZone(row.started_at ?? row.created_at, profile.timezone) >= shiftDate(today, -6),
  ).length;
  const workoutsPreviousWeek = rows.workouts.filter((row) => {
    const date = dateInZone(row.started_at ?? row.created_at, profile.timezone);
    return row.completed === true && date >= shiftDate(today, -13) && date <= shiftDate(today, -7);
  }).length;
  const sync: SyncStatus = {
    mode: "personal",
    label: rows.healthRecords.length ? "Supabase workspace" : "Connected · waiting for records",
    detail: rows.healthRecords.length
      ? "Your records are stored in your authenticated Supabase workspace."
      : "No health measurements have been logged or synced yet.",
    lastRecordAt: rows.healthRecords
      .map((row) => hostedString(row.start_time))
      .sort()
      .at(-1) ?? null,
    recordCount: rows.healthRecords.length,
    bySource: [...new Set(rows.healthRecords.map((row) => hostedSource(row.source)))].map((source) => ({
      source,
      count: rows.healthRecords.filter((row) => hostedSource(row.source) === source).length,
    })),
  };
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
    readiness: computeReadiness({ profile, today: todayMetrics, baselineDays: baseline14, sleepQuality: sleep?.quality ?? null }),
    insights: buildInsights({ profile, today: todayMetrics, previous7, nutrition, targets, workoutsThisWeek, workoutsPreviousWeek }),
    sync,
    workoutsThisWeek,
    workoutsPreviousWeek,
    goalWeight: goals.find((goal) => goal.id === "goal-weight")?.currentValue ?? profile.weightKg,
  };
}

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

export async function loadCoachContext(today = todayStr()): Promise<CoachContext> {
  if (!usesHostedDatabase()) return getCoachContext(today);
  const dashboard = await loadDashboardData(today);
  const [catalog, workouts, goals, weightHistory] = await Promise.all([
    loadHostedFoodCatalog(),
    loadWorkouts(12),
    loadGoals(),
    loadWeightHistory(),
  ]);
  return {
    profile: dashboard.profile,
    today,
    todayMetrics: dashboard.todayMetrics,
    previous7: dashboard.previous7,
    targets: dashboard.targets,
    nutrition: dashboard.nutrition,
    meals: dashboard.meals,
    catalog,
    workouts,
    workoutsThisWeek: dashboard.workoutsThisWeek,
    workoutsPreviousWeek: dashboard.workoutsPreviousWeek,
    habits: dashboard.habits,
    goals,
    readiness: dashboard.readiness,
    insights: dashboard.insights,
    weightHistory,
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

export async function loadMeals(date: string): Promise<Record<MealType, FoodLogEntry[]>> {
  return (await loadDashboardData(date)).meals;
}

export async function loadSleepEntries(days = 14, today = todayStr()): Promise<SleepEntry[]> {
  if (!usesHostedDatabase()) return getSleepEntries(days, today);
  const profile = await loadHostedProfile();
  if (!profile) return [];
  const rows = await loadHostedWorkspaceRows(today, days);
  return rows.sleepRecords.map((row) => {
    const metadata =
      row.metadata && typeof row.metadata === "object" ? (row.metadata as Record<string, unknown>) : {};
    const start = hostedString(row.start_time);
    const end = hostedString(row.end_time);
    return {
      id: hostedString(row.id),
      date: dateInZone(end, profile.timezone),
      bedtime: start,
      wakeTime: end,
      durationMin: Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60_000)),
      deepMin: hostedNumber(metadata.deepMin),
      remMin: hostedNumber(metadata.remMin),
      lightMin: hostedNumber(metadata.lightMin),
      awakeMin: hostedNumber(metadata.awakeMin),
      quality: hostedNumber(metadata.quality, 3),
      notes: hostedString(row.notes),
      source: hostedSource(row.source),
      isDemo: false,
    };
  });
}

export async function loadWorkouts(limit = 30): Promise<WorkoutSession[]> {
  if (!usesHostedDatabase()) return getWorkouts(limit);
  const { workouts } = await loadHostedWorkspaceRows(todayStr(), 3650);
  return workouts.slice(0, limit).map((row) => ({
    id: hostedString(row.id),
    date: dateInZone(row.started_at ?? row.created_at, "Asia/Kolkata"),
    name: hostedString(row.title),
    category: hostedString(row.activity_type),
    durationMin: hostedNumber(row.duration_min),
    calories: hostedNumber(row.estimated_calories_kcal),
    exercises: [],
    completed: row.completed === true,
    source: hostedSource(row.source),
    isDemo: false,
    createdAt: hostedString(row.created_at),
  }));
}

export async function loadGoals(): Promise<Goal[]> {
  if (!usesHostedDatabase()) return getGoals();
  const dashboard = await loadDashboardData();
  return dashboard.habits.length >= 0
    ? (await loadHostedWorkspaceRows(todayStr(), 3650)).goals.map((row) => ({
        id: hostedString(row.id),
        title: hostedString(row.title),
        category: hostedString(row.category),
        targetValue: hostedNumber(row.target_value),
        currentValue: hostedNumber(row.current_value),
        unit: hostedString(row.unit),
        deadline: typeof row.deadline === "string" ? row.deadline : null,
        status: hostedString(row.status, "active") as Goal["status"],
        createdAt: hostedString(row.created_at),
      }))
    : [];
}

export async function loadAiMessages(limit = 50): Promise<CoachMessage[]> {
  if (!usesHostedDatabase()) return getAiMessages(limit);
  const { messages } = await loadHostedWorkspaceRows(todayStr(), 3650);
  return messages.slice(0, limit).reverse().map((row) => ({
    id: hostedString(row.id),
    role: hostedString(row.role) === "user" ? "user" : "assistant",
    content: hostedString(row.content),
    model: typeof row.model === "string" ? row.model : null,
    createdAt: hostedString(row.created_at),
  }));
}

export async function loadWeightHistory(limit = 60): Promise<Array<{ date: string; weightKg: number; source: MetricSource }>> {
  if (!usesHostedDatabase()) return getWeightHistory(limit);
  const { healthRecords } = await loadHostedWorkspaceRows(todayStr(), 3650);
  return healthRecords
    .filter((row) => row.record_type === "weight_kg")
    .sort((a, b) => hostedString(a.start_time).localeCompare(hostedString(b.start_time)))
    .slice(-limit)
    .map((row) => ({
      date: dateInZone(row.start_time, "Asia/Kolkata"),
      weightKg: hostedNumber(row.value),
      source: hostedSource(row.source),
    }));
}

export async function loadHabitsWithStatus(today = todayStr()): Promise<HabitWithStatus[]> {
  if (!usesHostedDatabase()) return getHabitsWithStatus(today);
  return (await loadDashboardData(today)).habits;
}

export async function loadHabitCompletionRate(today = todayStr(), days = 7): Promise<number> {
  if (!usesHostedDatabase()) return getHabitCompletionRate(today, days);
  const { habits, habitLogs } = await loadHostedWorkspaceRows(today, Math.max(days, 61));
  if (!habits.length) return 0;
  const start = shiftDate(today, -(days - 1));
  const count = habitLogs.filter(
    (row) => row.completed === true && hostedString(row.local_date) >= start && hostedString(row.local_date) <= today,
  ).length;
  return Math.min(100, Math.round((count / (habits.length * days)) * 100));
}

export async function loadHealthRecordSummary(): Promise<ReturnType<typeof getHealthRecordSummary>> {
  if (!usesHostedDatabase()) return getHealthRecordSummary();
  const { healthRecords } = await loadHostedWorkspaceRows(todayStr(), 3650);
  const byType = new Map<string, Array<Record<string, unknown>>>();
  for (const row of healthRecords) {
    const type = hostedString(row.record_type);
    byType.set(type, [...(byType.get(type) ?? []), row]);
  }
  return [...byType.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([type, records]) => {
    const times = records.map((row) => hostedString(row.start_time)).sort();
    const sources = [...new Set(records.map((row) => hostedString(row.source_app) || hostedString(row.source)))];
    return {
      type,
      count: records.length,
      earliest: dateInZone(times[0], "Asia/Kolkata"),
      latest: dateInZone(times.at(-1), "Asia/Kolkata"),
      sources: sources.join(","),
      lastSourceLabel: sources.at(-1) ?? "Unknown",
    };
  });
}

export async function loadSyncStatus(): Promise<SyncStatus> {
  if (!usesHostedDatabase()) return getSyncStatus();
  return (await loadDashboardData()).sync;
}
