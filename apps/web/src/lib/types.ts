export type WorkspaceMode = "demo" | "personal";

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";

export type MetricSource = "demo" | "manual" | "health_connect" | "import";

export interface Profile {
  id: number;
  name: string;
  age: number;
  sex: "female" | "male" | "other" | "unspecified";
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
  mode: WorkspaceMode;
  onboarded: boolean;
  updatedAt: string;
}

export interface NutritionInfo {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
}

export interface FoodItem extends NutritionInfo {
  id: string;
  name: string;
  category: string;
  region: string;
  servingLabel: string;
  servingGrams: number;
  source: string;
  isCustom?: boolean;
}

export interface FoodLogEntry extends NutritionInfo {
  id: string;
  date: string;
  meal: MealType;
  foodId: string | null;
  foodName: string;
  quantity: number;
  servingLabel: string;
  grams: number;
  source: MetricSource;
  isDemo: boolean;
  createdAt: string;
}

export interface SleepEntry {
  id: string;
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
  source: MetricSource;
  isDemo: boolean;
}

export interface HeartRateSample {
  time: string;
  bpm: number;
}

export interface DailyMetrics {
  date: string;
  steps: number;
  distanceKm: number;
  activeCalories: number;
  restingHr: number | null;
  sleepMinutes: number;
  deepMin: number;
  remMin: number;
  lightMin: number;
  awakeMin: number;
  waterMl: number;
  workoutMinutes: number;
  weightKg: number | null;
  spo2: number | null;
  heartRate: HeartRateSample[];
  sources: Record<string, MetricSource | "mixed" | "none">;
}

export interface Habit {
  id: string;
  title: string;
  emoji: string;
  targetPerWeek: number;
  color: string;
  createdAt: string;
}

export interface HabitWithStatus extends Habit {
  completedToday: boolean;
  completedThisWeek: number;
  streak: number;
}

export interface Goal {
  id: string;
  title: string;
  category: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  deadline: string | null;
  status: "active" | "completed" | "paused";
  createdAt: string;
}

export interface WorkoutExercise {
  name: string;
  sets: number;
  reps: string;
  restSec: number;
  target: string;
  instructions: string;
}

export interface WorkoutPlan {
  id: string;
  title: string;
  category: string;
  level: string;
  durationMin: number;
  estimatedCalories: number;
  focus: string;
  warmup: string[];
  exercises: WorkoutExercise[];
  cooldown: string[];
  rationale: string[];
}

export interface WorkoutSession {
  id: string;
  date: string;
  name: string;
  category: string;
  durationMin: number;
  calories: number;
  exercises: { name: string; sets: number; reps: string; completed: boolean }[];
  completed: boolean;
  source: MetricSource;
  isDemo: boolean;
  createdAt: string;
}

export interface ReadinessComponent {
  key: string;
  label: string;
  score: number | null;
  weight: number;
  detail: string;
}

export interface ReadinessResult {
  score: number | null;
  label: string;
  components: ReadinessComponent[];
  availableComponents: number;
}

export interface Insight {
  id: string;
  tone: "positive" | "neutral" | "attention";
  title: string;
  body: string;
  href?: string;
}

export interface MacroTotals extends NutritionInfo {
  mealCount: number;
}

export interface CoachMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  model: string | null;
  createdAt: string;
}
