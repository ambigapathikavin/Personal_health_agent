"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, PERSONAL_TABLES, withTransaction } from "./db";
import { seedDemoWorkspace } from "./seed";
import { scaleNutrition } from "./nutrition";
import { shiftDate, todayStr, uid } from "./utils";
import type { WorkoutExercise } from "./types";
import { assertAuthorizedMutation } from "./supabase/server";
import {
  addHostedCustomFood,
  addHostedFood,
  addHostedGoal,
  addHostedHabit,
  addHostedHealthRecord,
  addHostedSleep,
  addHostedWater,
  addHostedWorkout,
  clearHostedCoachHistory,
  clearHostedHealthData,
  deleteHostedFood,
  deleteHostedGoal,
  deleteHostedHabit,
  deleteHostedWorkout,
  deleteLastHostedWater,
  toggleHostedHabit,
  updateHostedGoal,
} from "./supabase/mutations";
import {
  loadHostedFoodCatalog,
  loadHostedWorkspaceRows,
  saveHostedProfile,
  usesHostedDatabase,
} from "./supabase/repository";

export interface ActionState {
  ok: boolean;
  message: string;
}

function refresh() {
  revalidatePath("/", "layout");
}

function s(fd: FormData, key: string): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

const optionalPositive = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
  z.number().finite().positive().nullable(),
);

const profileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  age: z.coerce.number().int().min(13, "Age must be between 13 and 100").max(100, "Age must be between 13 and 100"),
  sex: z.enum(["female", "male", "other", "unspecified"]),
  heightCm: z.coerce.number().min(100, "Height looks too low").max(250, "Height looks too high"),
  weightKg: z.coerce.number().min(25, "Weight looks too low").max(350, "Weight looks too high"),
  targetWeightKg: optionalPositive.refine((v) => v === null || (v >= 25 && v <= 350), "Target weight must be between 25 and 350 kg"),
  fitnessGoal: z.string().trim().min(2, "Describe your fitness goal").max(200),
  activityLevel: z.string().trim().min(2, "Choose an activity level").max(80),
  dietaryPreference: z.string().trim().min(2, "Choose a dietary preference").max(200),
  allergies: z.string().trim().max(300),
  equipment: z.string().trim().max(300),
  workoutMinutes: z.coerce.number().int().min(10, "Workout duration must be at least 10 minutes").max(180, "Workout duration must be 180 minutes or less"),
  sleepHours: z.coerce.number().min(4, "Sleep target must be at least 4 hours").max(12, "Sleep target must be 12 hours or less"),
  waterTargetMl: z.coerce.number().int().min(500, "Water target must be at least 500 ml").max(8000, "Water target must be 8,000 ml or less"),
  stepGoal: z.coerce.number().int().min(1000, "Step goal must be at least 1,000").max(60000, "Step goal must be 60,000 or less"),
  calorieTarget: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().finite().min(800, "Calorie target must be at least 800 kcal if set").max(8000, "Calorie target must be 8,000 kcal or less").nullable(),
  ),
  proteinTargetG: z.coerce.number().min(20, "Protein target must be at least 20 g").max(400, "Protein target must be 400 g or less"),
  timezone: z.string().trim().min(1).max(80),
});

function parseProfile(fd: FormData) {
  return profileSchema.safeParse({
    name: s(fd, "name"),
    age: s(fd, "age"),
    sex: s(fd, "sex") || "unspecified",
    heightCm: s(fd, "heightCm"),
    weightKg: s(fd, "weightKg"),
    targetWeightKg: s(fd, "targetWeightKg"),
    fitnessGoal: s(fd, "fitnessGoal"),
    activityLevel: s(fd, "activityLevel"),
    dietaryPreference: s(fd, "dietaryPreference"),
    allergies: s(fd, "allergies"),
    equipment: s(fd, "equipment"),
    workoutMinutes: s(fd, "workoutMinutes"),
    sleepHours: s(fd, "sleepHours"),
    waterTargetMl: s(fd, "waterTargetMl"),
    stepGoal: s(fd, "stepGoal"),
    calorieTarget: s(fd, "calorieTarget"),
    proteinTargetG: s(fd, "proteinTargetG"),
    timezone: s(fd, "timezone") || "Asia/Kolkata",
  });
}

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form values.";
}

function insertDefaultHabits(db = getDb()) {
  const defaults: Array<[string, string, number, string]> = [
    ["Morning walk", "🚶", 5, "emerald"],
    ["Workout", "🏋️", 4, "violet"],
    ["Hit water target", "💧", 6, "cyan"],
    ["Log all meals", "🍽️", 6, "amber"],
    ["Sleep on time", "🌙", 5, "indigo"],
    ["Stretch for 10 min", "🧘", 5, "rose"],
  ];
  const stmt = db.prepare("INSERT INTO habits (id, title, emoji, target_per_week, color, created_at) VALUES (?, ?, ?, ?, ?, ?)");
  for (const [title, emoji, target, color] of defaults) stmt.run(uid("habit"), title, emoji, target, color, new Date().toISOString());
}

function wipePersonalData(db = getDb()) {
  for (const table of PERSONAL_TABLES) db.exec(`DELETE FROM ${table}`);
  db.exec("DELETE FROM profile");
  db.exec("DELETE FROM food_catalog WHERE is_custom = 1");
}

export async function completeOnboarding(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAuthorizedMutation();
  const parsed = parseProfile(fd);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const p = parsed.data;
  try {
    if (usesHostedDatabase()) {
      await saveHostedProfile({
        ...p,
        sleepTargetMin: Math.round(p.sleepHours * 60),
      });
      refresh();
      return { ok: true, message: "Your personal workspace is ready." };
    }
    const db = getDb();
    const existing = db.prepare("SELECT mode FROM profile WHERE id = 1").get() as { mode?: string } | undefined;
    const startingFromDemo = !existing || existing.mode === "demo";
    withTransaction((tx) => {
      if (startingFromDemo) {
        wipePersonalData(tx);
        insertDefaultHabits(tx);
      }
      tx.prepare(
        `INSERT INTO profile (id, name, age, sex, height_cm, weight_kg, target_weight_kg, fitness_goal, activity_level,
          dietary_preference, allergies, equipment, workout_minutes, sleep_target_min, water_target_ml, step_goal,
          calorie_target, protein_target_g, timezone, mode, onboarded, updated_at)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'personal', 1, ?)
         ON CONFLICT(id) DO UPDATE SET name=excluded.name, age=excluded.age, sex=excluded.sex, height_cm=excluded.height_cm,
          weight_kg=excluded.weight_kg, target_weight_kg=excluded.target_weight_kg, fitness_goal=excluded.fitness_goal,
          activity_level=excluded.activity_level, dietary_preference=excluded.dietary_preference, allergies=excluded.allergies,
          equipment=excluded.equipment, workout_minutes=excluded.workout_minutes, sleep_target_min=excluded.sleep_target_min,
          water_target_ml=excluded.water_target_ml, step_goal=excluded.step_goal, calorie_target=excluded.calorie_target,
          protein_target_g=excluded.protein_target_g, timezone=excluded.timezone, mode=excluded.mode, onboarded=1,
          updated_at=excluded.updated_at`,
      ).run(
        p.name, p.age, p.sex, p.heightCm, p.weightKg, p.targetWeightKg, p.fitnessGoal, p.activityLevel, p.dietaryPreference,
        p.allergies, p.equipment, p.workoutMinutes, Math.round(p.sleepHours * 60), p.waterTargetMl, p.stepGoal,
        p.calorieTarget, p.proteinTargetG, p.timezone, new Date().toISOString(),
      );
      if (startingFromDemo) {
        tx.prepare("INSERT INTO health_records (id, date, type, value, unit, source, source_label, recorded_at, is_demo) VALUES (?, ?, 'weight_kg', ?, 'kg', 'manual', 'Onboarding profile', ?, 0)").run(uid("rec"), todayStr(), p.weightKg, new Date().toISOString());
      }
      tx.prepare("INSERT INTO sync_logs (id, source, status, message, imported_count, created_at) VALUES (?, 'workspace', 'ok', ?, 0, ?)").run(uid("sync"), startingFromDemo ? "Started personal workspace; demo data cleared" : "Profile updated", new Date().toISOString());
    });
    refresh();
    return { ok: true, message: startingFromDemo ? "Your personal workspace is ready. Demo data was cleared." : "Profile saved." };
  } catch (error) {
    console.error("completeOnboarding failed", error);
    return { ok: false, message: "Could not save your profile. Please try again." };
  }
}

export async function resetDemoWorkspace(): Promise<ActionState> {
  await assertAuthorizedMutation();
  if (usesHostedDatabase()) return { ok: false, message: "Demo data is only available in local development." };
  try {
    withTransaction((tx) => {
      wipePersonalData(tx);
      seedDemoWorkspace(tx);
      tx.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded', ?)").run(new Date().toISOString());
      tx.prepare("INSERT INTO sync_logs (id, source, status, message, imported_count, created_at) VALUES (?, 'workspace', 'ok', 'Demo workspace regenerated with fresh sample data', 0, ?)").run(uid("sync"), new Date().toISOString());
    });
    refresh();
    return { ok: true, message: "Demo workspace regenerated. All entries are sample data." };
  } catch (error) {
    console.error("resetDemoWorkspace failed", error);
    return { ok: false, message: "Could not regenerate demo data." };
  }
}

export async function clearAllWorkspaceData(): Promise<ActionState> {
  await assertAuthorizedMutation();
  try {
    if (usesHostedDatabase()) {
      await clearHostedHealthData();
      refresh();
      return { ok: true, message: "Your health logs have been deleted. Your profile was kept." };
    }
    withTransaction((tx) => {
      for (const table of PERSONAL_TABLES) tx.exec(`DELETE FROM ${table}`);
      tx.exec("DELETE FROM food_catalog WHERE is_custom = 1");
      tx.prepare("DELETE FROM health_records").run();
    });
    refresh();
    return { ok: true, message: "All logs and health records have been deleted. Your profile was kept." };
  } catch (error) {
    console.error("clearAllWorkspaceData failed", error);
    return { ok: false, message: "Could not clear workspace data." };
  }
}

const foodIdSchema = z.object({
  foodId: z.string().min(1),
  quantity: z.coerce.number().positive("Quantity must be greater than zero").max(20, "Quantity looks too large"),
  meal: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function logFood(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAuthorizedMutation();
  const parsed = foodIdSchema.safeParse({
    foodId: s(fd, "foodId"),
    quantity: s(fd, "quantity") || "1",
    meal: s(fd, "meal"),
    date: s(fd, "date") || undefined,
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the food entry." };
  if (usesHostedDatabase()) {
    const foods = await loadHostedFoodCatalog();
    const food = foods.find((item) => item.id === parsed.data.foodId);
    if (!food) return { ok: false, message: "That food was not found in the catalog." };
    const quantity = parsed.data.quantity;
    const scaled = scaleNutrition(food, quantity);
    await addHostedFood({
      date: parsed.data.date ?? todayStr(),
      meal: parsed.data.meal,
      foodId: food.isCustom ? food.id : null,
      foodName: food.name,
      quantity,
      servingLabel: food.servingLabel,
      grams: food.servingGrams * quantity,
      ...scaled,
    });
    refresh();
    return { ok: true, message: `${food.name} added to ${parsed.data.meal}.` };
  }
  const db = getDb();
  const food = db.prepare("SELECT * FROM food_catalog WHERE id = ?").get(parsed.data.foodId) as Record<string, unknown> | undefined;
  if (!food) return { ok: false, message: "That food was not found in the catalog." };
  const n = Number(parsed.data.quantity);
  const scaled = scaleNutrition(
    {
      calories: Number(food.calories),
      proteinG: Number(food.protein_g),
      carbsG: Number(food.carbs_g),
      fatG: Number(food.fat_g),
      fiberG: Number(food.fiber_g),
      sugarG: Number(food.sugar_g),
      sodiumMg: Number(food.sodium_mg),
    },
    n,
  );
  const date = parsed.data.date ?? todayStr();
  db.prepare(
    `INSERT INTO food_logs (id, date, meal, food_id, food_name, quantity, serving_label, grams, calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg, source, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', 0, ?)`,
  ).run(
    uid("food"), date, parsed.data.meal, parsed.data.foodId, String(food.name), n, String(food.serving_label), Number(food.serving_grams) * n,
    scaled.calories, scaled.proteinG, scaled.carbsG, scaled.fatG, scaled.fiberG, scaled.sugarG, scaled.sodiumMg, new Date().toISOString(),
  );
  refresh();
  return { ok: true, message: `${food.name} added to ${parsed.data.meal}.` };
}

export async function deleteFoodLog(fd: FormData): Promise<void> {
  await assertAuthorizedMutation();
  const id = s(fd, "id");
  if (!id) return;
  if (usesHostedDatabase()) {
    await deleteHostedFood(id);
    refresh();
    return;
  }
  getDb().prepare("DELETE FROM food_logs WHERE id = ?").run(id);
  refresh();
}

const customFoodSchema = z.object({
  name: z.string().trim().min(2, "Food name is required").max(80),
  servingLabel: z.string().trim().min(1, "Serving description is required").max(80),
  servingGrams: z.coerce.number().positive("Serving weight must be positive").max(5000),
  calories: z.coerce.number().min(0).max(10000),
  proteinG: z.coerce.number().min(0).max(500),
  carbsG: z.coerce.number().min(0).max(1000),
  fatG: z.coerce.number().min(0).max(500),
  fiberG: z.coerce.number().min(0).max(200),
  sugarG: z.coerce.number().min(0).max(500),
  sodiumMg: z.coerce.number().min(0).max(50000),
  meal: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  quantity: z.coerce.number().positive().max(20),
});

export async function addCustomFood(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAuthorizedMutation();
  const parsed = customFoodSchema.safeParse({
    name: s(fd, "name"),
    servingLabel: s(fd, "servingLabel"),
    servingGrams: s(fd, "servingGrams"),
    calories: s(fd, "calories") || "0",
    proteinG: s(fd, "proteinG") || "0",
    carbsG: s(fd, "carbsG") || "0",
    fatG: s(fd, "fatG") || "0",
    fiberG: s(fd, "fiberG") || "0",
    sugarG: s(fd, "sugarG") || "0",
    sodiumMg: s(fd, "sodiumMg") || "0",
    meal: s(fd, "meal"),
    quantity: s(fd, "quantity") || "1",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the food values." };
  const p = parsed.data;
  const id = uid("custom");
  const scaled = scaleNutrition(p, p.quantity);
  if (usesHostedDatabase()) {
    const foodId = await addHostedCustomFood(p);
    await addHostedFood({
      date: todayStr(),
      meal: p.meal,
      foodId,
      foodName: p.name,
      quantity: p.quantity,
      servingLabel: p.servingLabel,
      grams: p.servingGrams * p.quantity,
      ...scaled,
    });
    refresh();
    return { ok: true, message: `${p.name} saved to My foods and logged to ${p.meal}.` };
  }
  withTransaction((tx) => {
    tx.prepare(
      `INSERT INTO food_catalog (id, name, category, region, serving_label, serving_grams, calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg, source, is_custom)
       VALUES (?, ?, 'Custom', 'My foods', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'User-entered label or estimate', 1)`,
    ).run(id, p.name, p.servingLabel, p.servingGrams, p.calories, p.proteinG, p.carbsG, p.fatG, p.fiberG, p.sugarG, p.sodiumMg);
    tx.prepare(
      `INSERT INTO food_logs (id, date, meal, food_id, food_name, quantity, serving_label, grams, calories, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg, source, is_demo, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', 0, ?)`,
    ).run(uid("food"), todayStr(), p.meal, id, p.name, p.quantity, p.servingLabel, p.servingGrams * p.quantity, scaled.calories, scaled.proteinG, scaled.carbsG, scaled.fatG, scaled.fiberG, scaled.sugarG, scaled.sodiumMg, new Date().toISOString());
  });
  refresh();
  return { ok: true, message: `${p.name} saved to My foods and logged to ${p.meal}.` };
}

export async function logWater(fd: FormData): Promise<void> {
  await assertAuthorizedMutation();
  const amount = Number(s(fd, "amountMl"));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 5000) return;
  const date = s(fd, "date") || todayStr();
  if (usesHostedDatabase()) {
    await addHostedWater(amount, date);
    refresh();
    return;
  }
  getDb()
    .prepare("INSERT INTO water_logs (id, date, amount_ml, source, is_demo, created_at) VALUES (?, ?, ?, 'manual', 0, ?)")
    .run(uid("water"), date, Math.round(amount), new Date().toISOString());
  refresh();
}

export async function deleteLastWaterLog(): Promise<void> {
  await assertAuthorizedMutation();
  if (usesHostedDatabase()) {
    await deleteLastHostedWater(todayStr());
    refresh();
    return;
  }
  const db = getDb();
  const row = db.prepare("SELECT id, date FROM water_logs WHERE date = ? ORDER BY rowid DESC LIMIT 1").get(todayStr()) as { id?: string } | undefined;
  if (row?.id) {
    db.prepare("DELETE FROM water_logs WHERE id = ?").run(row.id);
    refresh();
  }
}

const metricSchema = z.object({
  metric: z.enum(["steps", "distance_km", "active_calories", "resting_hr", "weight_kg", "spo2"]),
  value: z.coerce.number().positive("Value must be greater than zero"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export async function logHealthMetric(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAuthorizedMutation();
  const parsed = metricSchema.safeParse({ metric: s(fd, "metric"), value: s(fd, "value"), date: s(fd, "date") || todayStr() });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the value." };
  const { metric, value, date } = parsed.data;
  const limits: Record<typeof metric, [number, number, string]> = {
    steps: [1, 200000, "steps"],
    distance_km: [0.01, 500, "km"],
    active_calories: [1, 20000, "kcal"],
    resting_hr: [25, 220, "bpm"],
    weight_kg: [25, 350, "kg"],
    spo2: [50, 100, "%"],
  };
  const [min, max, unit] = limits[metric];
  if (value < min || value > max) return { ok: false, message: `Value must be between ${min} and ${max} ${unit}.` };
  if (usesHostedDatabase()) {
    await addHostedHealthRecord({ metric, value, date, unit });
    refresh();
    return { ok: true, message: "Health record saved." };
  }
  withTransaction((tx) => {
    tx.prepare(
      "INSERT INTO health_records (id, date, type, value, unit, source, source_label, recorded_at, is_demo) VALUES (?, ?, ?, ?, ?, 'manual', 'Manual log', ?, 0)",
    ).run(uid("rec"), date, metric, value, unit, new Date().toISOString());
    if (metric === "weight_kg") tx.prepare("UPDATE profile SET weight_kg = ?, updated_at = ? WHERE id = 1").run(value, new Date().toISOString());
  });
  refresh();
  return { ok: true, message: "Health record saved." };
}

const sleepSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  bedtime: z.string().regex(/^\d{2}:\d{2}$/, "Enter a bedtime like 22:45"),
  wakeTime: z.string().regex(/^\d{2}:\d{2}$/, "Enter a wake time like 06:30"),
  quality: z.coerce.number().int().min(1).max(5),
  deepMin: z.preprocess((v) => (v === "" ? 0 : Number(v)), z.number().min(0).max(1000)),
  remMin: z.preprocess((v) => (v === "" ? 0 : Number(v)), z.number().min(0).max(1000)),
  awakeMin: z.preprocess((v) => (v === "" ? 0 : Number(v)), z.number().min(0).max(1000)),
  notes: z.string().trim().max(300),
});

function sleepDurationMinutes(wakeDate: string, bedtime: string, wakeTime: string): number {
  const [bh] = bedtime.split(":").map(Number);
  const bedDay = bh >= 12 ? shiftDate(wakeDate, -1) : wakeDate;
  const bed = new Date(`${bedDay}T${bedtime}:00`).getTime();
  const wake = new Date(`${wakeDate}T${wakeTime}:00`).getTime();
  return Math.round((wake - bed) / 60000);
}

export async function logSleep(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await assertAuthorizedMutation();
  const parsed = sleepSchema.safeParse({
    date: s(fd, "date") || todayStr(),
    bedtime: s(fd, "bedtime"),
    wakeTime: s(fd, "wakeTime"),
    quality: s(fd, "quality") || "3",
    deepMin: s(fd, "deepMin"),
    remMin: s(fd, "remMin"),
    awakeMin: s(fd, "awakeMin"),
    notes: s(fd, "notes"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the sleep values." };
  const p = parsed.data;
  const duration = sleepDurationMinutes(p.date, p.bedtime, p.wakeTime);
  if (duration < 60 || duration > 1440) return { ok: false, message: "Sleep duration must be between 1 and 24 hours. Check bedtime and wake time." };
  const stages = p.deepMin + p.remMin + p.awakeMin;
  if (stages > duration) return { ok: false, message: "Deep, REM and awake minutes cannot add up to more than total time in bed." };
  const light = duration - stages;
  if (usesHostedDatabase()) {
    await addHostedSleep({
      date: p.date,
      bedtime: p.bedtime,
      wakeTime: p.wakeTime,
      durationMin: duration,
      deepMin: Math.round(p.deepMin),
      remMin: Math.round(p.remMin),
      lightMin: Math.round(light),
      awakeMin: Math.round(p.awakeMin),
      quality: p.quality,
      notes: p.notes,
    });
    refresh();
    return { ok: true, message: `Sleep saved: ${Math.floor(duration / 60)}h ${duration % 60}m.` };
  }
  withTransaction((tx) => {
    tx.prepare("DELETE FROM sleep_sessions WHERE date = ?").run(p.date);
    tx.prepare(
      `INSERT INTO sleep_sessions (id, date, bedtime, wake_time, duration_min, deep_min, rem_min, light_min, awake_min, quality, notes, source, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', 0)`,
    ).run(uid("sleep"), p.date, `${p.date}T${p.bedtime}`, `${p.date}T${p.wakeTime}`, duration, Math.round(p.deepMin), Math.round(p.remMin), Math.round(light), Math.round(p.awakeMin), p.quality, p.notes);
  });
  refresh();
  return { ok: true, message: `Sleep saved: ${Math.floor(duration / 60)}h ${duration % 60}m.` };
}

export async function toggleHabit(fd: FormData): Promise<void> {
  await assertAuthorizedMutation();
  const habitId = s(fd, "habitId");
  const date = s(fd, "date") || todayStr();
  if (!habitId) return;
  if (usesHostedDatabase()) {
    await toggleHostedHabit(habitId, date);
    refresh();
    return;
  }
  const db = getDb();
  const existing = db.prepare("SELECT 1 AS x FROM habit_logs WHERE habit_id = ? AND date = ?").get(habitId, date);
  if (existing) db.prepare("DELETE FROM habit_logs WHERE habit_id = ? AND date = ?").run(habitId, date);
  else db.prepare("INSERT INTO habit_logs (habit_id, date, completed) VALUES (?, ?, 1)").run(habitId, date);
  refresh();
}

const habitSchema = z.object({
  title: z.string().trim().min(2, "Habit name is required").max(60),
  emoji: z.string().trim().min(1).max(8),
  targetPerWeek: z.coerce.number().int().min(1).max(7),
});

export async function addHabit(fd: FormData): Promise<ActionState> {
  await assertAuthorizedMutation();
  const parsed = habitSchema.safeParse({ title: s(fd, "title"), emoji: s(fd, "emoji") || "✅", targetPerWeek: s(fd, "targetPerWeek") || "5" });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the habit." };
  if (usesHostedDatabase()) {
    await addHostedHabit(parsed.data);
    refresh();
    return { ok: true, message: "Habit added." };
  }
  const db = getDb();
  const count = Number((db.prepare("SELECT COUNT(*) AS c FROM habits").get() as { c: number }).c);
  const colors = ["emerald", "violet", "cyan", "amber", "indigo", "rose"];
  db.prepare("INSERT INTO habits (id, title, emoji, target_per_week, color, created_at) VALUES (?, ?, ?, ?, ?, ?)").run(
    uid("habit"), parsed.data.title, parsed.data.emoji, parsed.data.targetPerWeek, colors[count % colors.length], new Date().toISOString(),
  );
  refresh();
  return { ok: true, message: "Habit added." };
}

export async function deleteHabit(fd: FormData): Promise<void> {
  await assertAuthorizedMutation();
  const id = s(fd, "id");
  if (!id) return;
  if (usesHostedDatabase()) {
    await deleteHostedHabit(id);
    refresh();
    return;
  }
  getDb().prepare("DELETE FROM habits WHERE id = ?").run(id);
  refresh();
}

const goalSchema = z.object({
  title: z.string().trim().min(3, "Goal title is required").max(100),
  category: z.enum(["activity", "sleep", "nutrition", "fitness", "body", "habit", "other"]),
  targetValue: z.coerce.number().positive("Target must be greater than zero"),
  currentValue: z.coerce.number().min(0),
  unit: z.string().trim().min(1, "Unit is required").max(30),
  deadline: z.preprocess((v) => (v === "" || v === null ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()),
});

export async function addGoal(fd: FormData): Promise<ActionState> {
  await assertAuthorizedMutation();
  const parsed = goalSchema.safeParse({
    title: s(fd, "title"),
    category: s(fd, "category") || "other",
    targetValue: s(fd, "targetValue"),
    currentValue: s(fd, "currentValue") || "0",
    unit: s(fd, "unit"),
    deadline: s(fd, "deadline"),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the goal values." };
  const p = parsed.data;
  const status = p.currentValue >= p.targetValue ? "completed" : "active";
  if (usesHostedDatabase()) {
    await addHostedGoal(p);
    refresh();
    return { ok: true, message: "Goal added." };
  }
  getDb()
    .prepare("INSERT INTO goals (id, title, category, target_value, current_value, unit, deadline, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(uid("goal"), p.title, p.category, p.targetValue, p.currentValue, p.unit, p.deadline, status, new Date().toISOString());
  refresh();
  return { ok: true, message: "Goal added." };
}

export async function updateGoalProgress(fd: FormData): Promise<ActionState> {
  await assertAuthorizedMutation();
  const id = s(fd, "id");
  const value = Number(s(fd, "currentValue"));
  if (!id || !Number.isFinite(value) || value < 0) return { ok: false, message: "Enter a valid progress value." };
  if (usesHostedDatabase()) {
    const goals = await loadHostedWorkspaceRows(todayStr(), 3650);
    const goal = goals.goals.find((row) => row.id === id);
    if (!goal) return { ok: false, message: "Goal not found." };
    const status = goal.status === "paused" ? "paused" : value >= Number(goal.target_value) ? "completed" : "active";
    await updateHostedGoal(id, { current_value: value, status });
    refresh();
    return { ok: true, message: "Goal progress updated." };
  }
  const db = getDb();
  const goal = db.prepare("SELECT target_value, status FROM goals WHERE id = ?").get(id) as { target_value?: number; status?: string } | undefined;
  if (!goal) return { ok: false, message: "Goal not found." };
  const status = goal.status === "paused" ? "paused" : value >= Number(goal.target_value) ? "completed" : "active";
  db.prepare("UPDATE goals SET current_value = ?, status = ? WHERE id = ?").run(value, status, id);
  refresh();
  return { ok: true, message: "Goal progress updated." };
}

export async function toggleGoalStatus(fd: FormData): Promise<void> {
  await assertAuthorizedMutation();
  const id = s(fd, "id");
  if (!id) return;
  if (usesHostedDatabase()) {
    const goals = await loadHostedWorkspaceRows(todayStr(), 3650);
    const goal = goals.goals.find((row) => row.id === id);
    if (!goal) return;
    await updateHostedGoal(id, { status: goal.status === "paused" ? "active" : "paused" });
    refresh();
    return;
  }
  const db = getDb();
  const goal = db.prepare("SELECT status FROM goals WHERE id = ?").get(id) as { status?: string } | undefined;
  if (!goal) return;
  const next = goal.status === "paused" ? "active" : "paused";
  db.prepare("UPDATE goals SET status = ? WHERE id = ?").run(next, id);
  refresh();
}

export async function deleteGoal(fd: FormData): Promise<void> {
  await assertAuthorizedMutation();
  const id = s(fd, "id");
  if (!id) return;
  if (usesHostedDatabase()) {
    await deleteHostedGoal(id);
    refresh();
    return;
  }
  getDb().prepare("DELETE FROM goals WHERE id = ?").run(id);
  refresh();
}

const workoutSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(60),
  durationMin: z.coerce.number().int().min(1).max(600),
  calories: z.coerce.number().min(0).max(10000),
  exercises: z.array(z.object({
    name: z.string().trim().min(1).max(120),
    sets: z.number().int().min(1).max(30),
    reps: z.string().max(40),
    restSec: z.number().int().min(0).max(3600),
    target: z.string().max(300),
    instructions: z.string().max(1000),
  })).max(40),
});

export async function completeWorkoutSession(input: {
  name: string;
  category: string;
  durationMin: number;
  calories: number;
  exercises: WorkoutExercise[];
}): Promise<ActionState> {
  await assertAuthorizedMutation();
  const parsed = workoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Workout data was not valid." };
  const p = parsed.data;
  const stored = p.exercises.map((e) => ({ name: e.name, sets: e.sets, reps: e.reps, completed: true }));
  if (usesHostedDatabase()) {
    await addHostedWorkout({
      ...p,
      date: todayStr(),
    });
    refresh();
    return { ok: true, message: "Workout saved to history." };
  }
  getDb()
    .prepare("INSERT INTO workout_sessions (id, date, name, category, duration_min, calories, exercises_json, completed, source, is_demo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'manual', 0, ?)")
    .run(uid("workout"), todayStr(), p.name, p.category, p.durationMin, Math.round(p.calories), JSON.stringify(stored), new Date().toISOString());
  refresh();
  return { ok: true, message: "Workout saved to history." };
}

export async function deleteWorkoutSession(fd: FormData): Promise<void> {
  await assertAuthorizedMutation();
  const id = s(fd, "id");
  if (!id) return;
  if (usesHostedDatabase()) {
    await deleteHostedWorkout(id);
    refresh();
    return;
  }
  getDb().prepare("DELETE FROM workout_sessions WHERE id = ?").run(id);
  refresh();
}

export async function clearCoachHistory(): Promise<void> {
  await assertAuthorizedMutation();
  if (usesHostedDatabase()) {
    await clearHostedCoachHistory();
    refresh();
    return;
  }
  getDb().exec("DELETE FROM ai_messages");
  refresh();
}
