import { getDb } from "@/lib/db";
import { getProfile } from "@/lib/data";
import { todayStr } from "@/lib/utils";
import { assertAuthorizedMutation } from "@/lib/supabase/server";
import { loadHostedProfile, loadHostedWorkspaceRows, loadHostedFoodCatalog, usesHostedDatabase } from "@/lib/supabase/repository";

export const dynamic="force-dynamic";
export const runtime="nodejs";

export async function GET(){
  await assertAuthorizedMutation();
  if (usesHostedDatabase()) {
    const profile = await loadHostedProfile();
    if (!profile) return Response.json({error:"No profile"}, {status:404});
    const rows = await loadHostedWorkspaceRows(todayStr(), 36500);
    const exported = {
      schemaVersion: 1,
      app: "Kavin Health OS",
      exportedAt: new Date().toISOString(),
      privacyNote: "Contains personal health information. Keep this file private.",
      profile,
      healthRecords: rows.healthRecords,
      sleepSessions: rows.sleepRecords,
      foodLogs: rows.foodDiary,
      foodCatalog: (await loadHostedFoodCatalog()).filter((food) => food.isCustom),
      waterLogs: rows.waterLogs,
      workoutSessions: rows.workouts,
      habits: rows.habits,
      habitLogs: rows.habitLogs,
      goals: rows.goals,
      coachMessages: rows.messages,
    };
    return new Response(JSON.stringify(exported, null, 2), {headers:{
      "Content-Type":"application/json; charset=utf-8",
      "Content-Disposition":`attachment; filename="kavin-health-backup-${todayStr()}.json"`,
      "Cache-Control":"no-store, private",
      "X-Content-Type-Options":"nosniff",
    }});
  }
  const profile=getProfile();if(!profile)return Response.json({error:"No profile"}, {status:404});
  const db=getDb();
  const exported={
    schemaVersion:1,
    app:"Kavin Health OS",
    exportedAt:new Date().toISOString(),
    privacyNote:"Contains personal health information. Keep this file private.",
    profile,
    healthRecords:db.prepare("SELECT * FROM health_records ORDER BY recorded_at").all(),
    sleepSessions:db.prepare("SELECT * FROM sleep_sessions ORDER BY date").all(),
    foodLogs:db.prepare("SELECT * FROM food_logs ORDER BY date,created_at").all(),
    foodCatalog:db.prepare("SELECT * FROM food_catalog WHERE is_custom=1 ORDER BY name").all(),
    waterLogs:db.prepare("SELECT * FROM water_logs ORDER BY date,created_at").all(),
    workoutSessions:db.prepare("SELECT * FROM workout_sessions ORDER BY date,created_at").all(),
    habits:db.prepare("SELECT * FROM habits ORDER BY created_at").all(),
    habitLogs:db.prepare("SELECT * FROM habit_logs ORDER BY date").all(),
    goals:db.prepare("SELECT * FROM goals ORDER BY created_at").all(),
    coachMessages:db.prepare("SELECT id,role,content,model,created_at FROM ai_messages ORDER BY rowid").all(),
  };
  return new Response(JSON.stringify(exported,null,2),{headers:{
    "Content-Type":"application/json; charset=utf-8",
    "Content-Disposition":`attachment; filename="kavin-health-backup-${todayStr()}.json"`,
    "Cache-Control":"no-store, private",
    "X-Content-Type-Options":"nosniff",
  }});
}
