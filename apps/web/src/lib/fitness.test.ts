import { describe, expect, it } from "vitest";
import { estimateCalories, generateWorkoutPlan } from "./fitness";
import type { Profile } from "./types";

const baseProfile = {
  fitnessGoal: "Build strength and improve energy",
  activityLevel: "Moderately active",
  equipment: "Bodyweight, yoga mat",
  workoutMinutes: 30,
} as Pick<Profile, "fitnessGoal" | "activityLevel" | "equipment" | "workoutMinutes">;

describe("workout planner", () => {
  it("uses the available time and returns warm-up, main set and cool-down", () => {
    const plan = generateWorkoutPlan({ profile: baseProfile, recentSessions: [], today: "2026-12-21", seed: 1 });
    expect(plan.durationMin).toBe(30);
    expect(plan.warmup.length).toBeGreaterThan(0);
    expect(plan.exercises.length).toBeGreaterThanOrEqual(3);
    expect(plan.cooldown.length).toBeGreaterThan(0);
  });

  it("chooses recovery after five recent sessions", () => {
    const sessions = Array.from({ length: 5 }, (_, i) => ({
      date: `2026-12-${String(20 - i).padStart(2, "0")}`,
      durationMin: 40,
      category: "Strength",
    }));
    const plan = generateWorkoutPlan({ profile: baseProfile, recentSessions: sessions, today: "2026-12-21" });
    expect(plan.category).toBe("Mobility & Recovery");
    expect(plan.rationale.join(" ")).toContain("intentionally lighter");
  });

  it("does not suggest dumbbell movements when unavailable", () => {
    const plan = generateWorkoutPlan({ profile: baseProfile, recentSessions: [], today: "2026-12-21" });
    expect(plan.exercises.some((e) => /dumbbell/i.test(e.name))).toBe(false);
  });

  it("bounds calorie estimate by positive duration", () => {
    expect(estimateCalories(30, 2)).toBeGreaterThan(0);
  });
});
