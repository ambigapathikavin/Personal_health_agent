import { describe, expect, it } from "vitest";
import { buildInsights, computeReadiness } from "./insights";
import type { DailyMetrics, Profile } from "./types";

const profile = { sleepTargetMin: 450, stepGoal: 8000, waterTargetMl: 2000 } as Pick<Profile, "sleepTargetMin" | "stepGoal" | "waterTargetMl">;

function day(date: string, patch: Partial<DailyMetrics> = {}): DailyMetrics {
  return {
    date, steps: 0, distanceKm: 0, activeCalories: 0, restingHr: null, sleepMinutes: 0,
    deepMin: 0, remMin: 0, lightMin: 0, awakeMin: 0, waterMl: 0, workoutMinutes: 0,
    weightKg: null, spo2: null, heartRate: [], sources: {},
    ...patch,
  };
}

describe("readiness and insight safety", () => {
  it("does not produce readiness with fewer than three signals", () => {
    const result = computeReadiness({
      profile,
      today: day("2026-12-21", { steps: 1000 }),
      baselineDays: [],
      sleepQuality: null,
    });
    expect(result.score).toBeNull();
    expect(result.label).toBe("More data needed");
  });

  it("does not create a comparison from insufficient days", () => {
    const result = buildInsights({
      profile,
      today: day("2026-12-21"),
      previous7: [day("2026-12-20")],
      nutrition: { calories: 0, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0, sugarG: 0, sodiumMg: 0, mealCount: 0 },
      targets: { calories: null, proteinG: 90, carbsG: null, fatG: null, fiberG: null, waterMl: 2000 },
      workoutsThisWeek: 0,
      workoutsPreviousWeek: 0,
    });
    expect(result).toEqual([]);
  });
});
