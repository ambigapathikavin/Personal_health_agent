import type { DatabaseSync } from "node:sqlite";
import { shiftDate, todayStr } from "./utils";

type FoodSeed = Omit<import("./types").FoodItem, "isCustom"> & { isCustom?: boolean };

/**
 * Reference catalog. Nutrition values are typical per-serving estimates compiled
 * for home cooking and should be treated as estimates, not laboratory values.
 */
export const FOOD_CATALOG: FoodSeed[] = [
  { id: "idli", name: "Idli", category: "Breakfast", region: "Tamil Nadu", servingLabel: "1 idli (40 g)", servingGrams: 40, calories: 58, proteinG: 1.8, carbsG: 11.8, fatG: 0.3, fiberG: 0.6, sugarG: 0.2, sodiumMg: 55, source: "Home cooking reference estimate" },
  { id: "dosa", name: "Plain Dosa", category: "Breakfast", region: "Tamil Nadu", servingLabel: "1 dosa (80 g)", servingGrams: 80, calories: 168, proteinG: 4.0, carbsG: 27.0, fatG: 4.8, fiberG: 1.3, sugarG: 0.6, sodiumMg: 210, source: "Home cooking reference estimate" },
  { id: "masala-dosa", name: "Masala Dosa", category: "Breakfast", region: "Tamil Nadu", servingLabel: "1 dosa (150 g)", servingGrams: 150, calories: 285, proteinG: 6.2, carbsG: 42.0, fatG: 10.5, fiberG: 2.4, sugarG: 1.2, sodiumMg: 430, source: "Home cooking reference estimate" },
  { id: "ven-pongal", name: "Ven Pongal", category: "Breakfast", region: "Tamil Nadu", servingLabel: "1 bowl (200 g)", servingGrams: 200, calories: 267, proteinG: 7.2, carbsG: 38.0, fatG: 9.6, fiberG: 3.0, sugarG: 0.8, sodiumMg: 380, source: "Home cooking reference estimate" },
  { id: "upma", name: "Rava Upma", category: "Breakfast", region: "South India", servingLabel: "1 bowl (180 g)", servingGrams: 180, calories: 248, proteinG: 6.5, carbsG: 36.0, fatG: 9.2, fiberG: 2.6, sugarG: 1.0, sodiumMg: 350, source: "Home cooking reference estimate" },
  { id: "idiyappam", name: "Idiyappam", category: "Breakfast", region: "Tamil Nadu", servingLabel: "2 pieces (80 g)", servingGrams: 80, calories: 124, proteinG: 2.2, carbsG: 27.2, fatG: 0.6, fiberG: 0.8, sugarG: 0.2, sodiumMg: 18, source: "Home cooking reference estimate" },
  { id: "puttu", name: "Puttu", category: "Breakfast", region: "South India", servingLabel: "1 cup (100 g)", servingGrams: 100, calories: 178, proteinG: 3.4, carbsG: 38.0, fatG: 1.0, fiberG: 2.2, sugarG: 0.4, sodiumMg: 22, source: "Home cooking reference estimate" },
  { id: "medu-vadai", name: "Medu Vadai", category: "Snack", region: "Tamil Nadu", servingLabel: "1 piece (40 g)", servingGrams: 40, calories: 132, proteinG: 4.3, carbsG: 13.0, fatG: 7.0, fiberG: 1.8, sugarG: 0.4, sodiumMg: 190, source: "Home cooking reference estimate" },
  { id: "sambar", name: "Sambar", category: "Side", region: "Tamil Nadu", servingLabel: "1 bowl (150 g)", servingGrams: 150, calories: 118, proteinG: 5.8, carbsG: 16.5, fatG: 3.4, fiberG: 4.2, sugarG: 2.1, sodiumMg: 420, source: "Home cooking reference estimate" },
  { id: "rasam", name: "Tomato Rasam", category: "Side", region: "Tamil Nadu", servingLabel: "1 bowl (150 g)", servingGrams: 150, calories: 58, proteinG: 2.0, carbsG: 8.6, fatG: 1.8, fiberG: 1.8, sugarG: 2.6, sodiumMg: 400, source: "Home cooking reference estimate" },
  { id: "coconut-chutney", name: "Coconut Chutney", category: "Side", region: "South India", servingLabel: "2 tbsp (30 g)", servingGrams: 30, calories: 72, proteinG: 1.2, carbsG: 3.2, fatG: 6.2, fiberG: 2.0, sugarG: 0.8, sodiumMg: 110, source: "Home cooking reference estimate" },
  { id: "curd-rice", name: "Curd Rice", category: "Lunch", region: "Tamil Nadu", servingLabel: "1 bowl (220 g)", servingGrams: 220, calories: 298, proteinG: 8.5, carbsG: 47.0, fatG: 8.0, fiberG: 1.4, sugarG: 4.2, sodiumMg: 390, source: "Home cooking reference estimate" },
  { id: "steamed-rice", name: "Steamed Rice", category: "Staple", region: "India", servingLabel: "1 cup cooked (150 g)", servingGrams: 150, calories: 195, proteinG: 4.0, carbsG: 42.6, fatG: 0.5, fiberG: 0.6, sugarG: 0.1, sodiumMg: 2, source: "Home cooking reference estimate" },
  { id: "brown-rice", name: "Brown Rice", category: "Staple", region: "India", servingLabel: "1 cup cooked (150 g)", servingGrams: 150, calories: 165, proteinG: 3.8, carbsG: 34.0, fatG: 1.3, fiberG: 2.7, sugarG: 0.3, sodiumMg: 5, source: "Home cooking reference estimate" },
  { id: "lemon-rice", name: "Lemon Rice", category: "Lunch", region: "South India", servingLabel: "1 bowl (180 g)", servingGrams: 180, calories: 276, proteinG: 5.0, carbsG: 46.0, fatG: 7.5, fiberG: 1.5, sugarG: 1.2, sodiumMg: 320, source: "Home cooking reference estimate" },
  { id: "tamarind-rice", name: "Tamarind Rice", category: "Lunch", region: "South India", servingLabel: "1 bowl (180 g)", servingGrams: 180, calories: 305, proteinG: 5.6, carbsG: 48.0, fatG: 10.2, fiberG: 2.0, sugarG: 2.8, sodiumMg: 390, source: "Home cooking reference estimate" },
  { id: "chapati", name: "Chapati", category: "Staple", region: "India", servingLabel: "1 chapati (45 g)", servingGrams: 45, calories: 112, proteinG: 3.4, carbsG: 20.0, fatG: 2.2, fiberG: 2.4, sugarG: 0.5, sodiumMg: 170, source: "Home cooking reference estimate" },
  { id: "parotta", name: "Parotta", category: "Staple", region: "Tamil Nadu", servingLabel: "1 piece (90 g)", servingGrams: 90, calories: 294, proteinG: 6.0, carbsG: 40.0, fatG: 12.0, fiberG: 1.2, sugarG: 0.8, sodiumMg: 340, source: "Home cooking reference estimate" },
  { id: "dal-tadka", name: "Dal Tadka", category: "Dinner", region: "India", servingLabel: "1 bowl (180 g)", servingGrams: 180, calories: 198, proteinG: 11.0, carbsG: 27.0, fatG: 5.2, fiberG: 5.5, sugarG: 2.0, sodiumMg: 410, source: "Home cooking reference estimate" },
  { id: "rajma", name: "Rajma Curry", category: "Dinner", region: "India", servingLabel: "1 bowl (200 g)", servingGrams: 200, calories: 238, proteinG: 12.5, carbsG: 34.0, fatG: 6.0, fiberG: 8.2, sugarG: 3.0, sodiumMg: 420, source: "Home cooking reference estimate" },
  { id: "chana-masala", name: "Chana Masala", category: "Dinner", region: "India", servingLabel: "1 bowl (200 g)", servingGrams: 200, calories: 246, proteinG: 11.8, carbsG: 36.0, fatG: 7.2, fiberG: 8.0, sugarG: 4.2, sodiumMg: 430, source: "Home cooking reference estimate" },
  { id: "paneer-butter-masala", name: "Paneer Butter Masala", category: "Dinner", region: "India", servingLabel: "1 bowl (180 g)", servingGrams: 180, calories: 342, proteinG: 15.0, carbsG: 16.0, fatG: 24.0, fiberG: 2.2, sugarG: 6.5, sodiumMg: 480, source: "Home cooking reference estimate" },
  { id: "palak-paneer", name: "Palak Paneer", category: "Dinner", region: "India", servingLabel: "1 bowl (180 g)", servingGrams: 180, calories: 268, proteinG: 15.5, carbsG: 12.0, fatG: 18.0, fiberG: 4.0, sugarG: 3.0, sodiumMg: 430, source: "Home cooking reference estimate" },
  { id: "chicken-curry", name: "Home-style Chicken Curry", category: "Dinner", region: "South India", servingLabel: "1 bowl (200 g)", servingGrams: 200, calories: 286, proteinG: 27.0, carbsG: 10.0, fatG: 15.0, fiberG: 2.4, sugarG: 3.0, sodiumMg: 460, source: "Home cooking reference estimate" },
  { id: "mutton-curry", name: "Mutton Curry", category: "Dinner", region: "South India", servingLabel: "1 bowl (200 g)", servingGrams: 200, calories: 334, proteinG: 26.0, carbsG: 9.0, fatG: 21.0, fiberG: 2.0, sugarG: 2.5, sodiumMg: 470, source: "Home cooking reference estimate" },
  { id: "fish-curry", name: "Fish Curry", category: "Dinner", region: "Tamil Nadu", servingLabel: "1 bowl (200 g)", servingGrams: 200, calories: 226, proteinG: 25.0, carbsG: 8.0, fatG: 10.0, fiberG: 1.6, sugarG: 2.6, sodiumMg: 440, source: "Home cooking reference estimate" },
  { id: "boiled-egg", name: "Boiled Egg", category: "Protein", region: "India", servingLabel: "1 large egg (50 g)", servingGrams: 50, calories: 78, proteinG: 6.3, carbsG: 0.6, fatG: 5.3, fiberG: 0, sugarG: 0.6, sodiumMg: 62, source: "Home cooking reference estimate" },
  { id: "egg-omelette", name: "Two-egg Omelette", category: "Breakfast", region: "India", servingLabel: "1 omelette (110 g)", servingGrams: 110, calories: 196, proteinG: 13.2, carbsG: 2.0, fatG: 14.6, fiberG: 0.4, sugarG: 1.2, sodiumMg: 260, source: "Home cooking reference estimate" },
  { id: "paneer", name: "Paneer", category: "Protein", region: "India", servingLabel: "50 g", servingGrams: 50, calories: 132, proteinG: 9.0, carbsG: 1.8, fatG: 10.0, fiberG: 0, sugarG: 0.6, sodiumMg: 42, source: "Home cooking reference estimate" },
  { id: "milk", name: "Toned Milk", category: "Dairy", region: "India", servingLabel: "1 glass (200 ml)", servingGrams: 200, calories: 116, proteinG: 6.4, carbsG: 9.6, fatG: 6.0, fiberG: 0, sugarG: 9.6, sodiumMg: 84, source: "Home cooking reference estimate" },
  { id: "curd", name: "Plain Curd", category: "Dairy", region: "India", servingLabel: "1 cup (150 g)", servingGrams: 150, calories: 98, proteinG: 5.4, carbsG: 7.4, fatG: 5.0, fiberG: 0, sugarG: 7.4, sodiumMg: 70, source: "Home cooking reference estimate" },
  { id: "filter-coffee", name: "Filter Coffee with Milk", category: "Beverage", region: "Tamil Nadu", servingLabel: "1 tumbler (150 ml)", servingGrams: 150, calories: 74, proteinG: 2.8, carbsG: 8.8, fatG: 3.2, fiberG: 0, sugarG: 7.2, sodiumMg: 34, source: "Home cooking reference estimate" },
  { id: "tea", name: "Milk Tea", category: "Beverage", region: "India", servingLabel: "1 cup (150 ml)", servingGrams: 150, calories: 86, proteinG: 2.2, carbsG: 10.4, fatG: 3.8, fiberG: 0, sugarG: 8.8, sodiumMg: 30, source: "Home cooking reference estimate" },
  { id: "banana", name: "Banana", category: "Fruit", region: "India", servingLabel: "1 medium (118 g)", servingGrams: 118, calories: 105, proteinG: 1.3, carbsG: 27.0, fatG: 0.4, fiberG: 3.1, sugarG: 14.4, sodiumMg: 1, source: "Home cooking reference estimate" },
  { id: "apple", name: "Apple", category: "Fruit", region: "India", servingLabel: "1 medium (180 g)", servingGrams: 180, calories: 95, proteinG: 0.5, carbsG: 25.0, fatG: 0.3, fiberG: 4.3, sugarG: 19.0, sodiumMg: 2, source: "Home cooking reference estimate" },
  { id: "guava", name: "Guava", category: "Fruit", region: "Tamil Nadu", servingLabel: "1 medium (100 g)", servingGrams: 100, calories: 68, proteinG: 2.6, carbsG: 14.3, fatG: 1.0, fiberG: 5.4, sugarG: 8.9, sodiumMg: 2, source: "Home cooking reference estimate" },
  { id: "mango", name: "Mango", category: "Fruit", region: "Tamil Nadu", servingLabel: "1 cup slices (165 g)", servingGrams: 165, calories: 99, proteinG: 1.4, carbsG: 24.7, fatG: 0.6, fiberG: 2.6, sugarG: 22.5, sodiumMg: 2, source: "Home cooking reference estimate" },
  { id: "mixed-veg", name: "Mixed Vegetable Poriyal", category: "Side", region: "Tamil Nadu", servingLabel: "1 bowl (150 g)", servingGrams: 150, calories: 138, proteinG: 4.2, carbsG: 15.0, fatG: 7.2, fiberG: 5.2, sugarG: 5.0, sodiumMg: 290, source: "Home cooking reference estimate" },
  { id: "spinach", name: "Cooked Spinach", category: "Side", region: "India", servingLabel: "1 bowl (150 g)", servingGrams: 150, calories: 64, proteinG: 4.5, carbsG: 6.8, fatG: 2.6, fiberG: 3.6, sugarG: 1.4, sodiumMg: 210, source: "Home cooking reference estimate" },
  { id: "oats", name: "Cooked Oats", category: "Breakfast", region: "Global", servingLabel: "1 bowl (200 g)", servingGrams: 200, calories: 142, proteinG: 5.4, carbsG: 24.0, fatG: 2.8, fiberG: 4.0, sugarG: 0.8, sodiumMg: 4, source: "Home cooking reference estimate" },
  { id: "peanuts", name: "Roasted Peanuts", category: "Snack", region: "India", servingLabel: "30 g", servingGrams: 30, calories: 176, proteinG: 7.8, carbsG: 5.0, fatG: 14.8, fiberG: 2.5, sugarG: 1.3, sodiumMg: 220, source: "Home cooking reference estimate" },
  { id: "almonds", name: "Almonds", category: "Snack", region: "Global", servingLabel: "30 g (about 23 nuts)", servingGrams: 30, calories: 174, proteinG: 6.4, carbsG: 6.2, fatG: 15.0, fiberG: 3.8, sugarG: 1.3, sodiumMg: 0, source: "Home cooking reference estimate" },
  { id: "sweet-potato", name: "Boiled Sweet Potato", category: "Side", region: "India", servingLabel: "1 medium (150 g)", servingGrams: 150, calories: 129, proteinG: 2.4, carbsG: 30.0, fatG: 0.2, fiberG: 4.5, sugarG: 9.6, sodiumMg: 54, source: "Home cooking reference estimate" },
  { id: "whey-protein", name: "Whey Protein Powder", category: "Protein", region: "Global", servingLabel: "1 scoop (30 g)", servingGrams: 30, calories: 118, proteinG: 24.0, carbsG: 3.0, fatG: 1.5, fiberG: 0.5, sugarG: 1.5, sodiumMg: 95, source: "Packaged product label estimate" },
  { id: "ghee", name: "Ghee", category: "Fat", region: "India", servingLabel: "1 tsp (5 g)", servingGrams: 5, calories: 45, proteinG: 0, carbsG: 0, fatG: 5.0, fiberG: 0, sugarG: 0, sodiumMg: 0, source: "Home cooking reference estimate" },
  { id: "bread", name: "Whole Wheat Bread", category: "Staple", region: "Global", servingLabel: "2 slices (60 g)", servingGrams: 60, calories: 148, proteinG: 6.4, carbsG: 26.0, fatG: 2.0, fiberG: 4.0, sugarG: 3.2, sodiumMg: 260, source: "Packaged product label estimate" },
];

const BREAKFASTS = [
  [["idli", 3], ["sambar", 1], ["filter-coffee", 1]],
  [["masala-dosa", 1], ["coconut-chutney", 1], ["filter-coffee", 1]],
  [["ven-pongal", 1], ["sambar", 1], ["filter-coffee", 1]],
  [["oats", 1], ["milk", 1], ["banana", 1]],
  [["egg-omelette", 1], ["bread", 1], ["tea", 1]],
  [["idiyappam", 2], ["coconut-chutney", 1], ["banana", 1]],
  [["upma", 1], ["filter-coffee", 1]],
] as const;

const LUNCHES = [
  [["curd-rice", 1], ["mixed-veg", 1], ["rasam", 1]],
  [["steamed-rice", 1], ["sambar", 1], ["paneer-butter-masala", 1], ["curd", 1]],
  [["chapati", 2], ["chicken-curry", 1], ["mixed-veg", 1]],
  [["lemon-rice", 1], ["boiled-egg", 2], ["mixed-veg", 1]],
  [["brown-rice", 1], ["dal-tadka", 1], ["spinach", 1], ["curd", 1]],
  [["tamarind-rice", 1], ["sambar", 1], ["sweet-potato", 1]],
  [["chapati", 2], ["chana-masala", 1], ["mixed-veg", 1]],
] as const;

const DINNERS = [
  [["chapati", 2], ["dal-tadka", 1], ["mixed-veg", 1]],
  [["steamed-rice", 1], ["fish-curry", 1], ["spinach", 1]],
  [["idli", 2], ["rasam", 1], ["mixed-veg", 1]],
  [["chapati", 2], ["palak-paneer", 1], ["curd", 1]],
  [["brown-rice", 1], ["chicken-curry", 1], ["mixed-veg", 1]],
  [["dosa", 1], ["coconut-chutney", 1], ["rasam", 1]],
  [["chapati", 2], ["mutton-curry", 1], ["mixed-veg", 1]],
] as const;

const SNACKS = [
  [["banana", 1], ["almonds", 1]],
  [["filter-coffee", 1], ["guava", 1]],
  [["peanuts", 1], ["tea", 1]],
  [["apple", 1], ["curd", 1]],
  [["medu-vadai", 1], ["filter-coffee", 1]],
  [["whey-protein", 1], ["banana", 1]],
  [["mango", 1], ["peanuts", 1]],
] as const;

function mealTimes(meal: string, date: string): string {
  const time = meal === "breakfast" ? "08:15:00" : meal === "lunch" ? "13:10:00" : meal === "dinner" ? "20:30:00" : "17:15:00";
  return `${date}T${time}`;
}

function seededWave(dayOffset: number, base: number, amplitude: number, phase = 0): number {
  return Math.round(base + Math.sin((dayOffset + phase) * 0.9) * amplitude + Math.cos((dayOffset + phase) * 0.37) * amplitude * 0.45);
}

export function seedDemoWorkspace(db: DatabaseSync): void {
  const today = todayStr();

  db.prepare(
    `INSERT INTO profile (id, name, age, sex, height_cm, weight_kg, target_weight_kg, fitness_goal, activity_level,
      dietary_preference, allergies, equipment, workout_minutes, sleep_target_min, water_target_ml, step_goal,
      calorie_target, protein_target_g, timezone, mode, onboarded, updated_at)
     VALUES (1, 'Kavin', 24, 'male', 176, 78.6, 72, 'Build strength and improve energy', 'Moderately active',
      'Vegetarian and non-vegetarian options', '', 'Dumbbells, yoga mat, resistance bands, bodyweight',
      45, 450, 2500, 9000, 2200, 95, 'Asia/Kolkata', 'demo', 1, ?)
     ON CONFLICT(id) DO UPDATE SET mode='demo', onboarded=1`,
  ).run(new Date().toISOString());

  const foodsById = new Map(FOOD_CATALOG.map((f) => [f.id, f]));
  const insertFood = db.prepare(
    `INSERT OR IGNORE INTO food_catalog (id, name, category, region, serving_label, serving_grams, calories,
      protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg, source, is_custom)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
  );
  for (const f of FOOD_CATALOG) {
    insertFood.run(f.id, f.name, f.category, f.region, f.servingLabel, f.servingGrams, f.calories, f.proteinG, f.carbsG, f.fatG, f.fiberG, f.sugarG, f.sodiumMg, f.source);
  }

  const insertLog = db.prepare(
    `INSERT INTO food_logs (id, date, meal, food_id, food_name, quantity, serving_label, grams, calories, protein_g,
      carbs_g, fat_g, fiber_g, sugar_g, sodium_mg, source, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'demo', 1, ?)`,
  );

  const insertRecord = db.prepare(
    `INSERT INTO health_records (id, date, type, value, unit, source, source_label, source_app, source_device, external_id, recorded_at, is_demo, metadata_json)
     VALUES (?, ?, ?, ?, ?, 'demo', 'Sample data generator', NULL, NULL, NULL, ?, 1, NULL)`,
  );
  const insertSleep = db.prepare(
    `INSERT INTO sleep_sessions (id, date, bedtime, wake_time, duration_min, deep_min, rem_min, light_min, awake_min, quality, notes, source, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'demo', 1)`,
  );
  const insertWater = db.prepare(
    `INSERT INTO water_logs (id, date, amount_ml, source, is_demo, created_at) VALUES (?, ?, ?, 'demo', 1, ?)`,
  );
  const insertWorkout = db.prepare(
    `INSERT INTO workout_sessions (id, date, name, category, duration_min, calories, exercises_json, completed, source, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'demo', 1, ?)`,
  );
  const insertHabitLog = db.prepare(`INSERT OR IGNORE INTO habit_logs (habit_id, date, completed) VALUES (?, ?, 1)`);

  const habits = [
    ["habit-walk", "Morning walk", "🚶", 5, "emerald"],
    ["habit-workout", "Workout", "🏋️", 4, "violet"],
    ["habit-water", "Hit water target", "💧", 6, "cyan"],
    ["habit-meals", "Log all meals", "🍽️", 6, "amber"],
    ["habit-sleep", "Sleep on time", "🌙", 5, "indigo"],
    ["habit-stretch", "Stretch for 10 min", "🧘", 5, "rose"],
  ] as const;
  const insertHabit = db.prepare(
    `INSERT OR IGNORE INTO habits (id, title, emoji, target_per_week, color, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const h of habits) insertHabit.run(h[0], h[1], h[2], h[3], h[4], new Date().toISOString());

  const goals = [
    ["goal-weight", "Reach 72 kg", "body", 72, 78.6, "kg", shiftDate(today, 120), "active"],
    ["goal-steps", "Average 9,000 steps", "activity", 9000, 8420, "steps/day", shiftDate(today, 30), "active"],
    ["goal-strength", "Complete 16 workouts this month", "fitness", 16, 11, "workouts", shiftDate(today, 10), "active"],
    ["goal-sleep", "Sleep 7.5 hours consistently", "sleep", 450, 412, "min/night", shiftDate(today, 30), "active"],
  ] as const;
  const insertGoal = db.prepare(
    `INSERT OR IGNORE INTO goals (id, title, category, target_value, current_value, unit, deadline, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const g of goals) insertGoal.run(g[0], g[1], g[2], g[3], g[4], g[5], g[6], g[7], new Date().toISOString());

  const workoutTemplates: Array<{ ago: number; name: string; category: string; minutes: number; calories: number; exercises: Array<[string, number, string]> }> = [
    { ago: 1, name: "Upper Body Strength", category: "Strength", minutes: 42, calories: 312, exercises: [["Dumbbell bench press", 3, "10 reps"], ["One-arm dumbbell row", 3, "10 each side"], ["Shoulder press", 3, "8 reps"], ["Resistance band pull-apart", 2, "15 reps"]] },
    { ago: 3, name: "Brisk Evening Walk", category: "Walking", minutes: 35, calories: 182, exercises: [["Brisk walk", 1, "35 min"]] },
    { ago: 5, name: "Mobility & Yoga Flow", category: "Yoga", minutes: 26, calories: 96, exercises: [["Cat-cow flow", 2, "8 breaths"], ["Hip flexor stretch", 2, "45 sec each side"], ["Downward dog", 3, "5 breaths"]] },
    { ago: 8, name: "Full Body Strength", category: "Strength", minutes: 46, calories: 344, exercises: [["Goblet squat", 3, "10 reps"], ["Romanian deadlift", 3, "10 reps"], ["Incline push-up", 3, "8 reps"], ["Plank", 3, "35 sec"]] },
    { ago: 10, name: "Easy Run", category: "Running", minutes: 28, calories: 254, exercises: [["Easy-paced run", 1, "28 min"]] },
    { ago: 12, name: "Core & Stretch", category: "Mobility", minutes: 22, calories: 104, exercises: [["Dead bug", 3, "8 each side"], ["Bird dog", 3, "8 each side"], ["Full body stretch", 1, "8 min"]] },
  ];

  for (let offset = 13; offset >= 0; offset -= 1) {
    const date = shiftDate(today, -offset);
    const weekday = new Date(`${date}T12:00:00`).getDay();
    const stepBase = offset === 0 ? 8420 : weekday === 0 ? 5200 : weekday === 6 ? 7200 : 8800;
    const steps = Math.max(2500, seededWave(14 - offset, stepBase, 1500, 1));
    const sleepBase = offset === 0 ? 442 : 405 + (weekday === 6 ? 35 : 0);
    const sleepMin = Math.max(330, Math.min(510, seededWave(14 - offset, sleepBase, 38, 2)));
    const deep = Math.round(sleepMin * 0.21 + Math.sin(offset) * 6);
    const rem = Math.round(sleepMin * 0.23 + Math.cos(offset) * 5);
    const awake = 12 + ((offset * 7) % 14);
    const light = Math.max(120, sleepMin - deep - rem - awake);
    const water = offset === 0 ? 1750 : seededWave(14 - offset, 2220, 420, 3);
    const rhr = seededWave(14 - offset, 58, 3.2, 4);
    const activeCalories = Math.round(steps * 0.04 + (workoutTemplates.find((w) => w.ago === offset)?.calories ?? 0) * 0.55);

    insertRecord.run(`steps-${date}`, date, "steps", steps, "steps", `${date}T23:59:00`);
    insertRecord.run(`dist-${date}`, date, "distance_km", Math.round(steps * 0.00078 * 100) / 100, "km", `${date}T23:59:00`);
    insertRecord.run(`cal-${date}`, date, "active_calories", activeCalories, "kcal", `${date}T23:59:00`);
    insertRecord.run(`rhr-${date}`, date, "resting_hr", rhr, "bpm", `${date}T07:00:00`);
    insertRecord.run(`spo2-${date}`, date, "spo2", 97 + (offset % 3 === 0 ? 1 : 0), "%", `${date}T07:05:00`);

    const sampleHours = [7, 9, 12, 16, 19, 22];
    sampleHours.forEach((hour, idx) => {
      const bpm = Math.round(rhr + [2, 14, 6, 10, 8, 4][idx] + Math.sin(offset + idx) * 3);
      insertRecord.run(`hr-${date}-${hour}`, date, "heart_rate", bpm, "bpm", `${date}T${String(hour).padStart(2, "0")}:00:00`);
    });

    if (offset % 3 === 0) {
      const weight = Math.round((79.4 - (13 - offset) * 0.06 + Math.sin(offset) * 0.2) * 10) / 10;
      insertRecord.run(`weight-${date}`, date, "weight_kg", weight, "kg", `${date}T07:30:00`);
    }

    const prev = shiftDate(date, -1);
    insertSleep.run(
      `sleep-${date}`, date, `${prev}T22:55:00`, `${date}T06:17:00`, sleepMin, deep, rem, light, awake,
      offset === 0 ? 4 : 3 + (offset % 2),
    );

    insertWater.run(`water-${date}-1`, date, Math.round(water * 0.35), `${date}T09:00:00`);
    insertWater.run(`water-${date}-2`, date, Math.round(water * 0.4), `${date}T14:00:00`);
    insertWater.run(`water-${date}-3`, date, water - Math.round(water * 0.35) - Math.round(water * 0.4), `${date}T20:00:00`);

    const mealSets: Array<["breakfast" | "lunch" | "dinner" | "snack", readonly (readonly [string, number])[]]> = [
      ["breakfast", BREAKFASTS[(14 - offset) % BREAKFASTS.length]],
      ["lunch", LUNCHES[(14 - offset + 2) % LUNCHES.length]],
      ["dinner", DINNERS[(14 - offset + 4) % DINNERS.length]],
      ["snack", SNACKS[(14 - offset + 1) % SNACKS.length]],
    ];
    for (const [meal, items] of mealSets) {
      items.forEach(([foodId, qty], idx) => {
        const food = foodsById.get(foodId);
        if (!food) return;
        insertLog.run(
          `fl-${date}-${meal}-${idx}`, date, meal, food.id, food.name, qty, food.servingLabel,
          Math.round(food.servingGrams * qty), food.calories * qty, food.proteinG * qty, food.carbsG * qty,
          food.fatG * qty, food.fiberG * qty, food.sugarG * qty, food.sodiumMg * qty,
          mealTimes(meal, date),
        );
      });
    }
  }

  for (const w of workoutTemplates) {
    const date = shiftDate(today, -w.ago);
    const exercises = w.exercises.map(([name, sets, reps]) => ({ name, sets, reps, completed: true }));
    insertWorkout.run(`ws-${w.ago}`, date, w.name, w.category, w.minutes, w.calories, JSON.stringify(exercises), `${date}T18:30:00`);
  }

  for (let offset = 13; offset >= 0; offset -= 1) {
    const date = shiftDate(today, -offset);
    const logHabit = (id: string, chance: number, salt: number) => {
      const value = Math.abs(Math.sin((14 - offset + salt) * 12.9898) * 43758.5453) % 1;
      if (value < chance) insertHabitLog.run(id, date);
    };
    logHabit("habit-walk", 0.7, 1);
    logHabit("habit-workout", 0.52, 2);
    logHabit("habit-water", 0.66, 3);
    logHabit("habit-meals", 0.78, 4);
    logHabit("habit-sleep", 0.58, 5);
    logHabit("habit-stretch", 0.5, 6);
  }
  // Make today's demo checklist look like a day in progress.
  db.prepare("DELETE FROM habit_logs WHERE date = ? AND habit_id IN ('habit-water','habit-stretch','habit-workout')").run(today);
  insertHabitLog.run("habit-meals", today);
}
