import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { FOOD_CATALOG } from "../seed";
import type { FoodItem, Profile } from "../types";
import { createSupabaseServerClient } from "./server";
import { shiftDate, todayStr } from "../utils";

type DatabaseClient = SupabaseClient;
type ProfileRow = {
  user_id: string;
  display_name: string;
  age: number | null;
  sex: Profile["sex"];
  height_cm: number | null;
  weight_kg: number | null;
  target_weight_kg: number | null;
  fitness_goal: string | null;
  activity_level: string | null;
  dietary_preference: string | null;
  allergies: string | null;
  equipment: string | null;
  workout_minutes: number;
  sleep_target_min: number;
  water_target_ml: number;
  step_goal: number;
  calorie_target: number | null;
  protein_target_g: number;
  timezone: string;
  updated_at: string;
};

type FoodRow = {
  id: string;
  user_id: string | null;
  name: string;
  category: string;
  region: string | null;
  serving_label: string;
  serving_grams: number;
  calories_kcal: number;
  protein_g: number;
  carbohydrates_g: number;
  fat_g: number;
  fibre_g: number;
  sugar_g: number;
  sodium_mg: number;
  source: string;
  is_public_reference: boolean;
};

export interface HostedWorkspaceRows {
  healthRecords: Array<Record<string, unknown>>;
  heartRateRecords: Array<Record<string, unknown>>;
  sleepRecords: Array<Record<string, unknown>>;
  waterLogs: Array<Record<string, unknown>>;
  workouts: Array<Record<string, unknown>>;
  foodDiary: Array<Record<string, unknown>>;
  habits: Array<Record<string, unknown>>;
  habitLogs: Array<Record<string, unknown>>;
  goals: Array<Record<string, unknown>>;
  messages: Array<Record<string, unknown>>;
  syncLogs: Array<Record<string, unknown>>;
}

export function usesHostedDatabase(): boolean {
  return process.env.VERCEL === "1" || process.env.HEALTH_STORAGE_BACKEND === "supabase";
}

export async function getAuthenticatedDatabaseClient(): Promise<{
  client: DatabaseClient;
  user: User;
}> {
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new Error("Authentication required.");

  const allowlistedUserId = process.env.APP_ALLOWED_USER_ID;
  if (allowlistedUserId && data.user.id !== allowlistedUserId) {
    throw new Error("This account is not allowed to access this personal health workspace.");
  }
  if (process.env.NODE_ENV === "production" && !allowlistedUserId) {
    throw new Error("Production is blocked until APP_ALLOWED_USER_ID is configured.");
  }

  return { client, user: data.user };
}

function mapProfile(row: ProfileRow): Profile {
  return {
    id: 1,
    name: row.display_name,
    age: Number(row.age ?? 0),
    sex: row.sex ?? "unspecified",
    heightCm: Number(row.height_cm ?? 0),
    weightKg: Number(row.weight_kg ?? 0),
    targetWeightKg: row.target_weight_kg === null ? null : Number(row.target_weight_kg),
    fitnessGoal: row.fitness_goal ?? "",
    activityLevel: row.activity_level ?? "",
    dietaryPreference: row.dietary_preference ?? "",
    allergies: row.allergies ?? "",
    equipment: row.equipment ?? "",
    workoutMinutes: Number(row.workout_minutes ?? 30),
    sleepTargetMin: Number(row.sleep_target_min ?? 450),
    waterTargetMl: Number(row.water_target_ml ?? 2000),
    stepGoal: Number(row.step_goal ?? 8000),
    calorieTarget: row.calorie_target === null ? null : Number(row.calorie_target),
    proteinTargetG: Number(row.protein_target_g ?? 60),
    timezone: row.timezone || "Asia/Kolkata",
    mode: "personal",
    onboarded: true,
    updatedAt: row.updated_at,
  };
}

export async function loadHostedProfile(): Promise<Profile | null> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const { data, error } = await client
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle<ProfileRow>();
  if (error) throw new Error(`Could not load profile: ${error.message}`);
  return data ? mapProfile(data) : null;
}

export async function saveHostedProfile(input: {
  name: string;
  age: number;
  sex: Profile["sex"];
  heightCm: number;
  weightKg: number;
  targetWeightKg: number | null;
  fitnessGoal: string;
  activityLevel: string;
  dietaryPreference: string;
  allergies: string;
  equipment: string;
  workoutMinutes: number;
  sleepTargetMin: number;
  waterTargetMl: number;
  stepGoal: number;
  calorieTarget: number | null;
  proteinTargetG: number;
  timezone: string;
}): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const { error } = await client.from("profiles").upsert(
    {
      user_id: user.id,
      display_name: input.name,
      age: input.age,
      sex: input.sex,
      height_cm: input.heightCm,
      weight_kg: input.weightKg,
      target_weight_kg: input.targetWeightKg,
      fitness_goal: input.fitnessGoal,
      activity_level: input.activityLevel,
      dietary_preference: input.dietaryPreference,
      allergies: input.allergies,
      equipment: input.equipment,
      workout_minutes: input.workoutMinutes,
      sleep_target_min: input.sleepTargetMin,
      water_target_ml: input.waterTargetMl,
      step_goal: input.stepGoal,
      calorie_target: input.calorieTarget,
      protein_target_g: input.proteinTargetG,
      timezone: input.timezone,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) throw new Error(`Could not save profile: ${error.message}`);
}

function mapFood(row: FoodRow): FoodItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    region: row.region ?? "",
    servingLabel: row.serving_label,
    servingGrams: Number(row.serving_grams),
    calories: Number(row.calories_kcal),
    proteinG: Number(row.protein_g),
    carbsG: Number(row.carbohydrates_g),
    fatG: Number(row.fat_g),
    fiberG: Number(row.fibre_g),
    sugarG: Number(row.sugar_g),
    sodiumMg: Number(row.sodium_mg),
    source: row.source,
    isCustom: row.user_id !== null && !row.is_public_reference,
  };
}

export async function loadHostedFoodCatalog(query = ""): Promise<FoodItem[]> {
  const { client } = await getAuthenticatedDatabaseClient();
  const { data, error } = await client
    .from("food_items")
    .select("id,user_id,name,category,region,serving_label,serving_grams,calories_kcal,protein_g,carbohydrates_g,fat_g,fibre_g,sugar_g,sodium_mg,source,is_public_reference")
    .eq("is_public_reference", false)
    .order("name", { ascending: true })
    .limit(300);
  if (error) throw new Error(`Could not load custom foods: ${error.message}`);

  const search = query.trim().toLocaleLowerCase();
  const localFoods: FoodItem[] = FOOD_CATALOG.map((food) => ({ ...food, isCustom: false }));
  const customFoods = ((data ?? []) as FoodRow[]).map(mapFood);
  const foods = [...customFoods, ...localFoods];
  if (!search) return foods;
  return foods.filter((food) =>
    `${food.name} ${food.category} ${food.region}`.toLocaleLowerCase().includes(search),
  );
}

export async function loadHostedWorkspaceRows(
  today = todayStr(),
  days = 30,
): Promise<HostedWorkspaceRows> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const start = shiftDate(today, -(days - 1));
  // Include the preceding local evening for overnight sleep and UTC timestamps
  // whose local date is the first day in the requested range.
  const queryStart = shiftDate(start, -1);
  const results = await Promise.all([
    client.from("health_records").select("*").eq("user_id", user.id).gte("start_time", `${queryStart}T00:00:00Z`).lt("start_time", `${shiftDate(today, 1)}T00:00:00Z`),
    client.from("heart_rate_records").select("*").eq("user_id", user.id).gte("record_time", `${queryStart}T00:00:00Z`).lt("record_time", `${shiftDate(today, 1)}T00:00:00Z`),
    client.from("sleep_records").select("*").eq("user_id", user.id).gte("start_time", `${queryStart}T00:00:00Z`).lt("start_time", `${shiftDate(today, 1)}T00:00:00Z`).order("start_time", { ascending: true }),
    client.from("water_logs").select("*").eq("user_id", user.id).gte("local_date", start).lte("local_date", today).order("logged_at", { ascending: true }),
    client.from("workout_sessions").select("*").eq("user_id", user.id).gte("created_at", `${start}T00:00:00Z`).lt("created_at", `${shiftDate(today, 1)}T00:00:00Z`).order("created_at", { ascending: false }),
    client.from("food_diary").select("*").eq("user_id", user.id).gte("local_date", start).lte("local_date", today).order("logged_at", { ascending: true }),
    client.from("habits").select("*").eq("user_id", user.id).eq("is_active", true).order("created_at", { ascending: true }),
    client.from("habit_logs").select("*").eq("user_id", user.id).gte("local_date", shiftDate(today, -60)).lte("local_date", today),
    client.from("health_goals").select("*").eq("user_id", user.id).order("created_at", { ascending: true }),
    client.from("ai_messages").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100),
    client.from("sync_logs").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1),
  ]);
  const labels = [
    "health records",
    "heart-rate records",
    "sleep records",
    "water logs",
    "workout sessions",
    "food diary",
    "habits",
    "habit logs",
    "health goals",
    "AI messages",
    "sync history",
  ];
  for (let index = 0; index < results.length; index += 1) {
    const error = results[index].error;
    if (error) throw new Error(`Could not load ${labels[index] ?? "health data"}: ${error.message}`);
  }
  const rows = results.map((result) => (result.data ?? []) as Array<Record<string, unknown>>);
  return {
    healthRecords: rows[0],
    heartRateRecords: rows[1],
    sleepRecords: rows[2],
    waterLogs: rows[3],
    workouts: rows[4],
    foodDiary: rows[5],
    habits: rows[6],
    habitLogs: rows[7],
    goals: rows[8],
    messages: rows[9],
    syncLogs: rows[10],
  };
}

