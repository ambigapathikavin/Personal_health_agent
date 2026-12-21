import type { FoodItem, MacroTotals, Profile } from "./types";
import { round } from "./utils";

export interface NutritionTargets {
  calories: number | null;
  proteinG: number;
  carbsG: number | null;
  fatG: number | null;
  fiberG: number | null;
  waterMl: number;
}

export function emptyNutrition(): MacroTotals {
  return {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
    sugarG: 0,
    sodiumMg: 0,
    mealCount: 0,
  };
}

export function computeNutritionTargets(profile: Pick<Profile, "calorieTarget" | "proteinTargetG" | "waterTargetMl">): NutritionTargets {
  const calories = profile.calorieTarget && profile.calorieTarget > 0 ? profile.calorieTarget : null;
  return {
    calories,
    proteinG: Math.max(0, profile.proteinTargetG),
    carbsG: calories ? round((calories * 0.45) / 4) : null,
    fatG: calories ? round((calories * 0.27) / 9) : null,
    fiberG: calories ? round((calories / 1000) * 14) : null,
    waterMl: Math.max(0, profile.waterTargetMl),
  };
}

export function scaleNutrition(
  item: Pick<FoodItem, "calories" | "proteinG" | "carbsG" | "fatG" | "fiberG" | "sugarG" | "sodiumMg">,
  quantity: number,
) {
  const q = Math.max(0, quantity);
  return {
    calories: round(item.calories * q, 1),
    proteinG: round(item.proteinG * q, 1),
    carbsG: round(item.carbsG * q, 1),
    fatG: round(item.fatG * q, 1),
    fiberG: round(item.fiberG * q, 1),
    sugarG: round(item.sugarG * q, 1),
    sodiumMg: round(item.sodiumMg * q, 1),
  };
}

export function sumNutrition(
  entries: Array<Pick<FoodItem, "calories" | "proteinG" | "carbsG" | "fatG" | "fiberG" | "sugarG" | "sodiumMg">>,
): MacroTotals {
  const total = emptyNutrition();
  for (const e of entries) {
    total.calories += e.calories;
    total.proteinG += e.proteinG;
    total.carbsG += e.carbsG;
    total.fatG += e.fatG;
    total.fiberG += e.fiberG;
    total.sugarG += e.sugarG;
    total.sodiumMg += e.sodiumMg;
  }
  total.calories = round(total.calories, 1);
  total.proteinG = round(total.proteinG, 1);
  total.carbsG = round(total.carbsG, 1);
  total.fatG = round(total.fatG, 1);
  total.fiberG = round(total.fiberG, 1);
  total.sugarG = round(total.sugarG, 1);
  total.sodiumMg = round(total.sodiumMg, 1);
  total.mealCount = entries.length;
  return total;
}

export function isNonVegetarian(food: Pick<FoodItem, "name" | "category">): boolean {
  const n = `${food.name} ${food.category}`.toLowerCase();
  return /(chicken|mutton|fish|egg|prawn|meat|beef|pork)/.test(n);
}

export function isFoodAllowed(food: Pick<FoodItem, "name" | "category">, allergies: string, dietaryPreference = ""): boolean {
  const allergyText = allergies.toLowerCase();
  const name = food.name.toLowerCase();
  const nonVeg = isNonVegetarian(food);
  const pref = dietaryPreference.toLowerCase();
  const strictlyVeg = /vegetarian|vegan|veg only|pure veg/.test(pref) && !/non[- ]?veg/.test(pref);
  if (strictlyVeg && nonVeg) return false;
  if (/vegan/.test(pref) && /(milk|curd|paneer|ghee|whey|egg|chicken|mutton|fish)/.test(name)) return false;
  if (allergyText.trim()) {
    const chunks = allergyText.split(/[,;|/]+|\band\b/).map((s) => s.trim()).filter(Boolean);
    const groups: Array<[RegExp, RegExp]> = [
      [/milk|dairy|lactose/, /(milk|curd|paneer|ghee|whey|butter)/],
      [/egg/, /egg/],
      [/peanut|groundnut/, /peanut/],
      [/nut|almond|cashew/, /almond|peanut|cashew/],
      [/gluten|wheat/, /(chapati|bread|dosa|parotta|idiyappam|puri|oats)/],
      [/soy/, /soy/],
      [/fish|seafood/, /fish|prawn/],
    ];
    for (const [trigger, foodPattern] of groups) {
      if (chunks.some((c) => trigger.test(c)) && foodPattern.test(name)) return false;
    }
  }
  return true;
}

export interface MealSuggestion {
  meal: "Breakfast" | "Lunch" | "Dinner";
  title: string;
  items: Array<{ id: string; name: string; quantity: number; servingLabel: string }>;
  calories: number;
  proteinG: number;
  reason: string;
}

function buildSuggestion(
  catalog: FoodItem[],
  meal: MealSuggestion["meal"],
  title: string,
  picks: Array<[string, number]>,
  reason: string,
): MealSuggestion {
  const items: MealSuggestion["items"] = [];
  let calories = 0;
  let proteinG = 0;
  for (const [id, quantity] of picks) {
    const food = catalog.find((f) => f.id === id);
    if (!food) continue;
    const scaled = scaleNutrition(food, quantity);
    items.push({ id: food.id, name: food.name, quantity, servingLabel: food.servingLabel });
    calories += scaled.calories;
    proteinG += scaled.proteinG;
  }
  return { meal, title, items, calories: round(calories), proteinG: round(proteinG), reason };
}

export function suggestMeals(
  profile: Pick<Profile, "dietaryPreference" | "allergies">,
  catalog: FoodItem[],
  targets: NutritionTargets,
  consumedToday: Pick<MacroTotals, "proteinG" | "calories">,
): MealSuggestion[] {
  const allowed = (ids: Array<[string, number]>) => {
    const foods = ids.map(([id]) => catalog.find((f) => f.id === id)).filter(Boolean) as FoodItem[];
    return ids.length > 0 && foods.length === ids.length && foods.every((f) => isFoodAllowed(f, profile.allergies, profile.dietaryPreference));
  };
  const pref = profile.dietaryPreference.toLowerCase();
  const strictlyVeg = /vegetarian|vegan|veg only|pure veg/.test(pref) && !/non[- ]?veg/.test(pref);
  const remainingProtein = Math.max(0, round(targets.proteinG - consumedToday.proteinG));

  const candidates: Array<{ meal: MealSuggestion["meal"]; title: string; picks: Array<[string, number]>; veg: boolean; reason: string }> = [
    { meal: "Breakfast", title: "Oats, milk and banana bowl", picks: [["oats", 1], ["milk", 1], ["banana", 1]], veg: true, reason: "Slow carbs and fibre for steady morning energy." },
    { meal: "Breakfast", title: "Two-egg omelette with whole-wheat bread", picks: [["egg-omelette", 1], ["bread", 1], ["tea", 1]], veg: false, reason: "A protein-forward start with familiar South Indian breakfast habits." },
    { meal: "Breakfast", title: "Idli with sambar and chutney", picks: [["idli", 3], ["sambar", 1], ["coconut-chutney", 1]], veg: true, reason: "Lighter, fermented breakfast; pair with extra sambar for more protein." },
    { meal: "Lunch", title: "Chapati with chana masala, curd and vegetables", picks: [["chapati", 2], ["chana-masala", 1], ["curd", 1], ["mixed-veg", 1]], veg: true, reason: "Plant protein, fibre and a generous vegetable portion." },
    { meal: "Lunch", title: "Rice with chicken curry and mixed vegetables", picks: [["steamed-rice", 1], ["chicken-curry", 1], ["mixed-veg", 1]], veg: false, reason: "A complete plate with roughly a palm of protein and plenty of vegetables." },
    { meal: "Lunch", title: "Curd rice with mixed vegetable poriyal and rasam", picks: [["curd-rice", 1], ["mixed-veg", 1], ["rasam", 1]], veg: true, reason: "Comforting South Indian plate; add paneer or curd on the side to raise protein." },
    { meal: "Dinner", title: "Chapati with palak paneer", picks: [["chapati", 2], ["palak-paneer", 1]], veg: true, reason: "Protein and iron-rich greens in a lighter evening meal." },
    { meal: "Dinner", title: "Chapati with home-style chicken curry", picks: [["chapati", 2], ["chicken-curry", 1], ["mixed-veg", 1]], veg: false, reason: "Good protein at dinner without a heavy late-night meal." },
    { meal: "Dinner", title: "Dal tadka with chapati and vegetables", picks: [["dal-tadka", 1], ["chapati", 2], ["mixed-veg", 1]], veg: true, reason: "High-fibre, satisfying dinner that is easy on digestion." },
    { meal: "Dinner", title: "Brown rice with fish curry and spinach", picks: [["brown-rice", 1], ["fish-curry", 1], ["spinach", 1]], veg: false, reason: "Lean protein, whole grains and greens for a balanced evening plate." },
  ];

  const chosen = candidates.filter((c) => {
    if (!allowed(c.picks)) return false;
    if (strictlyVeg && !c.veg) return false;
    if (/vegan/.test(pref) && c.picks.some(([id]) => ["curd", "paneer"].includes(id))) return false;
    return true;
  });

  const result: MealSuggestion[] = [];
  for (const meal of ["Breakfast", "Lunch", "Dinner"] as const) {
    const options = chosen.filter((c) => c.meal === meal).sort((a, b) => {
      const aProt = buildSuggestion(catalog, a.meal, a.title, a.picks, a.reason).proteinG;
      const bProt = buildSuggestion(catalog, b.meal, b.title, b.picks, b.reason).proteinG;
      const aCalories = buildSuggestion(catalog, a.meal, a.title, a.picks, a.reason).calories;
      const bCalories = buildSuggestion(catalog, b.meal, b.title, b.picks, b.reason).calories;
      return remainingProtein > 25 ? bProt - aProt : aCalories - bCalories;
    });
    const pick = options[0];
    if (pick) result.push(buildSuggestion(catalog, pick.meal, pick.title, pick.picks, pick.reason));
  }
  return result;
}
