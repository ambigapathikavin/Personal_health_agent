import { describe, expect, it } from "vitest";
import { computeNutritionTargets, isFoodAllowed, scaleNutrition, suggestMeals } from "./nutrition";
import { FOOD_CATALOG } from "./seed";

describe("nutrition calculations", () => {
  it("scales a serving consistently", () => {
    expect(scaleNutrition(FOOD_CATALOG.find((f) => f.id === "idli")!, 3)).toMatchObject({
      calories: 174,
      proteinG: 5.4,
      carbsG: 35.4,
    });
  });

  it("does not invent a calorie target when none is set", () => {
    expect(computeNutritionTargets({ calorieTarget: null, proteinTargetG: 90, waterTargetMl: 2400 })).toMatchObject({
      calories: null,
      proteinG: 90,
      carbsG: null,
      fatG: null,
      fiberG: null,
    });
  });

  it("filters a recorded peanut allergy from meal suggestions", () => {
    const result = suggestMeals(
      { dietaryPreference: "Vegetarian", allergies: "peanuts" },
      FOOD_CATALOG,
      computeNutritionTargets({ calorieTarget: null, proteinTargetG: 80, waterTargetMl: 2000 }),
      { calories: 0, proteinG: 0 },
    );
    expect(result.length).toBeGreaterThan(0);
    expect(result.some((meal) => meal.items.some((item) => /peanut/i.test(item.name)))).toBe(false);
  });

  it("filters non-vegetarian foods for a vegetarian preference", () => {
    expect(isFoodAllowed(FOOD_CATALOG.find((f) => f.id === "chicken-curry")!, "", "Vegetarian")).toBe(false);
    expect(isFoodAllowed(FOOD_CATALOG.find((f) => f.id === "sambar")!, "", "Vegetarian")).toBe(true);
  });

  it("does not allow a vegan suggestion containing dairy", () => {
    expect(isFoodAllowed(FOOD_CATALOG.find((f) => f.id === "curd")!, "", "Vegan")).toBe(false);
  });
});
