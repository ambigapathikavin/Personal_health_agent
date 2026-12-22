import "server-only";

import type { WorkoutExercise } from "../types";
import { getAuthenticatedDatabaseClient } from "./repository";

function ensure(result: { error: { message: string } | null }, operation: string): void {
  if (result.error) throw new Error(`${operation}: ${result.error.message}`);
}

function recordTime(date: string): string {
  return `${date}T12:00:00.000Z`;
}

export async function addHostedFood(input: {
  date: string;
  meal: "breakfast" | "lunch" | "dinner" | "snack";
  foodId: string | null;
  foodName: string;
  quantity: number;
  servingLabel: string;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  source?: string;
}): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const foodItemId =
    input.foodId && /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(input.foodId) ? input.foodId : null;
  const { error } = await client.from("food_diary").insert({
    user_id: user.id,
    food_item_id: foodItemId,
    local_date: input.date,
    logged_at: new Date().toISOString(),
    meal_type: input.meal,
    food_name: input.foodName,
    quantity: input.quantity,
    serving_label: input.servingLabel,
    serving_grams: input.grams,
    calories_kcal: input.calories,
    protein_g: input.proteinG,
    carbohydrates_g: input.carbsG,
    fat_g: input.fatG,
    fibre_g: input.fiberG,
    sugar_g: input.sugarG,
    sodium_mg: input.sodiumMg,
    source: input.source ?? "manual",
    is_estimate: true,
  });
  ensure({ error }, "Could not log food");
}

export async function deleteHostedFood(id: string): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  ensure(await client.from("food_diary").delete().eq("user_id", user.id).eq("id", id), "Could not delete food");
}

export async function addHostedCustomFood(input: {
  name: string;
  servingLabel: string;
  servingGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
}): Promise<string> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const { data, error } = await client
    .from("food_items")
    .insert({
      user_id: user.id,
      name: input.name,
      category: "Custom",
      region: "My foods",
      serving_label: input.servingLabel,
      serving_grams: input.servingGrams,
      calories_kcal: input.calories,
      protein_g: input.proteinG,
      carbohydrates_g: input.carbsG,
      fat_g: input.fatG,
      fibre_g: input.fiberG,
      sugar_g: input.sugarG,
      sodium_mg: input.sodiumMg,
      source: "User-entered label or estimate",
      is_public_reference: false,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`Could not save custom food: ${error?.message ?? "No ID returned"}`);
  return data.id;
}

export async function addHostedWater(amountMl: number, date: string): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  ensure(
    await client.from("water_logs").insert({
      user_id: user.id,
      local_date: date,
      amount_ml: Math.round(amountMl),
      source: "manual",
      logged_at: new Date().toISOString(),
    }),
    "Could not save water log",
  );
}

export async function deleteLastHostedWater(date: string): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const { data, error } = await client
    .from("water_logs")
    .select("id")
    .eq("user_id", user.id)
    .eq("local_date", date)
    .order("logged_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  ensure({ error }, "Could not find water log");
  if (data) ensure(await client.from("water_logs").delete().eq("user_id", user.id).eq("id", data.id), "Could not delete water log");
}

export async function addHostedHealthRecord(input: {
  date: string;
  metric: string;
  value: number;
  unit: string;
}): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const recordedAt = recordTime(input.date);
  const { error } = await client.from("health_records").insert({
    user_id: user.id,
    record_type: input.metric,
    value: input.value,
    unit: input.unit,
    start_time: recordedAt,
    source: "manual",
    source_app: "Manual log",
    dedupe_hash: crypto.randomUUID(),
    timezone: "Asia/Kolkata",
    metadata: {},
    is_demo: false,
  });
  ensure({ error }, "Could not save health measurement");
  if (input.metric === "weight_kg") {
    ensure(
      await client
        .from("profiles")
        .update({ weight_kg: input.value, updated_at: new Date().toISOString() })
        .eq("user_id", user.id),
      "Could not update profile weight",
    );
  }
}

export async function addHostedSleep(input: {
  date: string;
  bedtime: string;
  wakeTime: string;
  durationMin: number;
  deepMin: number;
  remMin: number;
  lightMin: number;
  awakeMin: number;
  quality: number;
  notes: string;
}): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const start = new Date(`${input.date}T${input.bedtime}:00+05:30`);
  const endDate = input.bedtime > input.wakeTime ? new Date(`${input.date}T00:00:00+05:30`) : new Date(`${input.date}T00:00:00+05:30`);
  if (input.bedtime > input.wakeTime) endDate.setUTCDate(endDate.getUTCDate() + 1);
  const end = new Date(`${endDate.toISOString().slice(0, 10)}T${input.wakeTime}:00+05:30`);
  const { error: deleteError } = await client
    .from("sleep_records")
    .delete()
    .eq("user_id", user.id)
    .gte("end_time", `${input.date}T00:00:00+05:30`)
    .lt("end_time", `${new Date(`${input.date}T00:00:00+05:30`).toISOString().slice(0, 10)}T23:59:59+05:30`);
  ensure({ error: deleteError }, "Could not replace sleep log");
  const { error } = await client.from("sleep_records").insert({
    user_id: user.id,
    start_time: start.toISOString(),
    end_time: end.toISOString(),
    stage: null,
    source: "manual",
    dedupe_hash: crypto.randomUUID(),
    notes: input.notes,
    metadata: {
      durationMin: input.durationMin,
      deepMin: input.deepMin,
      remMin: input.remMin,
      lightMin: input.lightMin,
      awakeMin: input.awakeMin,
      quality: input.quality,
    },
  });
  ensure({ error }, "Could not save sleep log");
}

export async function toggleHostedHabit(habitId: string, date: string): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const { data, error } = await client
    .from("habit_logs")
    .select("id")
    .eq("user_id", user.id)
    .eq("habit_id", habitId)
    .eq("local_date", date)
    .maybeSingle();
  ensure({ error }, "Could not read habit status");
  if (data) {
    ensure(await client.from("habit_logs").delete().eq("user_id", user.id).eq("id", data.id), "Could not undo habit check-in");
  } else {
    ensure(
      await client.from("habit_logs").insert({ user_id: user.id, habit_id: habitId, local_date: date, completed: true }),
      "Could not save habit check-in",
    );
  }
}

export async function addHostedHabit(input: { title: string; emoji: string; targetPerWeek: number }): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  ensure(
    await client.from("habits").insert({
      user_id: user.id,
      title: input.title,
      emoji: input.emoji,
      target_per_week: input.targetPerWeek,
      is_active: true,
    }),
    "Could not add habit",
  );
}

export async function deleteHostedHabit(id: string): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  ensure(await client.from("habits").delete().eq("user_id", user.id).eq("id", id), "Could not delete habit");
}

export async function addHostedGoal(input: {
  title: string;
  category: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  deadline: string | null;
}): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  ensure(
    await client.from("health_goals").insert({
      user_id: user.id,
      title: input.title,
      category: input.category,
      target_value: input.targetValue,
      current_value: input.currentValue,
      unit: input.unit,
      deadline: input.deadline,
      status: input.currentValue >= input.targetValue ? "completed" : "active",
    }),
    "Could not add goal",
  );
}

export async function updateHostedGoal(
  id: string,
  update: { current_value?: number; status?: "active" | "completed" | "paused" },
): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  ensure(await client.from("health_goals").update(update).eq("user_id", user.id).eq("id", id), "Could not update goal");
}

export async function deleteHostedGoal(id: string): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  ensure(await client.from("health_goals").delete().eq("user_id", user.id).eq("id", id), "Could not delete goal");
}

export async function addHostedWorkout(input: {
  name: string;
  category: string;
  durationMin: number;
  calories: number;
  exercises: WorkoutExercise[];
  date: string;
}): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const startedAt = recordTime(input.date);
  const endedAt = new Date(new Date(startedAt).getTime() + input.durationMin * 60_000).toISOString();
  const { data, error } = await client
    .from("workout_sessions")
    .insert({
      user_id: user.id,
      title: input.name,
      activity_type: input.category,
      started_at: startedAt,
      ended_at: endedAt,
      duration_min: input.durationMin,
      estimated_calories_kcal: Math.round(input.calories),
      source: "manual",
      completed: true,
    })
    .select("id")
    .single();
  ensure({ error }, "Could not save workout");
  if (!data || input.exercises.length === 0) return;
  const { error: exerciseError } = await client.from("workout_exercises").insert(
    input.exercises.map((exercise, position) => ({
      user_id: user.id,
      session_id: data.id,
      name: exercise.name,
      sets: [{ sets: exercise.sets, reps: exercise.reps, restSec: exercise.restSec, target: exercise.target }],
      position,
      completed: true,
    })),
  );
  ensure({ error: exerciseError }, "Could not save workout exercises");
}

export async function deleteHostedWorkout(id: string): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  ensure(
    await client.from("workout_sessions").delete().eq("user_id", user.id).eq("id", id),
    "Could not delete workout",
  );
}

export async function clearHostedHealthData(): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const tables = [
    "ai_messages",
    "ai_conversations",
    "ai_insights",
    "habit_logs",
    "habits",
    "food_diary",
    "water_logs",
    "health_records",
    "heart_rate_records",
    "sleep_records",
    "activity_records",
    "exercise_sessions",
    "workout_exercises",
    "workout_sessions",
    "body_measurements",
    "health_goals",
    "nutrition_records",
    "sync_logs",
    "device_connections",
    "devices",
  ] as const;
  for (const table of tables) {
    const { error } = await client.from(table).delete().eq("user_id", user.id);
    ensure({ error }, `Could not clear ${table}`);
  }
  const { error } = await client.from("food_items").delete().eq("user_id", user.id).eq("is_public_reference", false);
  ensure({ error }, "Could not clear custom foods");
}

export async function addHostedCoachMessage(
  conversationId: string,
  role: "user" | "assistant",
  content: string,
  model: string | null,
): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  ensure(
    await client.from("ai_messages").insert({
      user_id: user.id,
      conversation_id: conversationId,
      role,
      content,
      model,
    }),
    "Could not save coach message",
  );
}

export async function getHostedConversationId(): Promise<string> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const { data, error } = await client
    .from("ai_conversations")
    .select("id")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  ensure({ error }, "Could not load coach conversation");
  if (data?.id) return data.id;
  const { data: created, error: insertError } = await client
    .from("ai_conversations")
    .insert({ user_id: user.id, title: "Health conversation" })
    .select("id")
    .single();
  if (insertError || !created) throw new Error(`Could not create coach conversation: ${insertError?.message ?? "No ID returned"}`);
  return created.id;
}

export async function clearHostedCoachHistory(): Promise<void> {
  const { client, user } = await getAuthenticatedDatabaseClient();
  const { error } = await client.from("ai_messages").delete().eq("user_id", user.id);
  ensure({ error }, "Could not clear coach history");
}

