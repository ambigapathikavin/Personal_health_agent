import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function todayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftDate(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function dateRange(endDate: string, days: number): string[] {
  const out: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) out.push(shiftDate(endDate, -i));
  return out;
}

export function formatDateLabel(dateStr: string, style: "short" | "long" = "short"): string {
  const d = new Date(`${dateStr}T12:00:00`);
  if (style === "long") {
    return d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  }
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" });
}

export function formatGreeting(date = new Date()): string {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function formatMinutes(total: number): string {
  if (!total || total <= 0) return "0m";
  const h = Math.floor(total / 60);
  const m = Math.round(total % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  } catch {
    return iso;
  }
}

export function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, value));
}

export function round(value: number, digits = 0): number {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
}

export function pct(value: number, target: number): number {
  if (!target || target <= 0) return 0;
  return Math.round((value / target) * 100);
}

export function safeNumber(value: FormDataEntryValue | null | undefined, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function sourceLabel(source: string): string {
  switch (source) {
    case "demo":
      return "Demo data";
    case "manual":
      return "Manual log";
    case "health_connect":
      return "Health Connect";
    case "mixed":
      return "Mixed sources";
    case "import":
      return "Imported file";
    default:
      return "No data";
  }
}

export function uid(prefix = "id"): string {
  return `${prefix}_${crypto.randomUUID()}`;
}
