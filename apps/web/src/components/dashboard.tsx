import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Flame,
  Footprints,
  HeartPulse,
  Moon,
  Sparkles,
  Timer,
  Waves,
} from "lucide-react";
import type { DashboardData } from "@/lib/data";
import { formatMinutes, pct, round } from "@/lib/utils";
import { AppShell, DataProvenance } from "./app-shell";
import { HeartRateChart, StepsChart } from "./charts";

function MetricCard({
  label,
  value,
  unit,
  foot,
  icon: Icon,
  progress,
  source,
  href,
  trend,
}: {
  label: string;
  value: string;
  unit?: string;
  foot: string;
  icon: typeof Footprints;
  progress?: number;
  source: string;
  href: string;
  trend?: "up" | "down";
}) {
  return (
    <Link href={href} className="card metric-card">
      <div className="metric-top">
        <span className="metric-label">{label}</span>
        <span className="metric-icon"><Icon size={14} strokeWidth={1.7} /></span>
      </div>
      <div className="metric-value">{value}{unit && <span className="metric-unit">{unit}</span>}</div>
      {progress !== undefined && <div className="metric-progress"><div className="metric-progress-fill" style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} /></div>}
      <div className="metric-foot">
        <span>{trend === "up" ? <ArrowUpRight size={11} className="spark" /> : trend === "down" ? <ArrowDownRight size={11} style={{ color: "#dd9b7b", marginRight: 4 }} /> : null}{foot}</span>
        <DataProvenance source={source} />
      </div>
    </Link>
  );
}

function WeekBars({ data, goal }: { data: DashboardData["series7"]; goal: number }) {
  const max = Math.max(goal, ...data.map((d) => d.steps), 1);
  return (
    <div className="week-bars" aria-label="Steps over the last seven days">
      {data.map((day, idx) => (
        <div className="week-col" key={day.date} title={`${day.steps.toLocaleString("en-IN")} steps`}>
          <span className="week-value">{day.steps >= 1000 ? `${round(day.steps / 1000, 1)}k` : day.steps || "—"}</span>
          <div className="week-track"><div className={`week-bar${idx === data.length - 1 ? " today" : ""}`} style={{ height: `${Math.max(4, Math.min(100, (day.steps / max) * 100))}%` }} /></div>
          <span className="week-label">{new Date(`${day.date}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short" })}</span>
        </div>
      ))}
    </div>
  );
}

export function Dashboard({ data }: { data: DashboardData }) {
  const { profile, todayMetrics, series7, series30, nutrition, readiness, insights, sleep, targets, habits } = data;
  const stepPct = pct(todayMetrics.steps, profile.stepGoal);
  const sleepPct = pct(todayMetrics.sleepMinutes, profile.sleepTargetMin);
  const caloriesPct = targets.calories ? pct(nutrition.calories, targets.calories) : undefined;
  const waterPct = pct(todayMetrics.waterMl, profile.waterTargetMl);
  const latestSleep = todayMetrics.sleepMinutes > 0 ? formatMinutes(todayMetrics.sleepMinutes) : "—";
  const sleepSource = todayMetrics.sources.sleepMinutes;
  const displayName = profile.name.split(/\s+/)[0];

  return (
    <AppShell profile={profile} sync={data.sync} pathname="/">
      <div className="page fade-up">
        <div className="heading-row">
          <div>
            <div className="eyebrow">Your health, in context</div>
            <h1 className="page-heading">A little more <strong>you</strong>, every day.</h1>
            <p className="page-description">Good to see you, {displayName}. Here’s what your day looks like so far.</p>
          </div>
          <div className="heading-actions">
            <Link className="btn" href="/activity"><Footprints size={14} /> Activity</Link>
            <Link className="btn btn-primary" href="/coach"><Sparkles size={14} /> Ask your coach</Link>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14 }}>
          <span className={profile.mode === "demo" ? "pill-demo" : "pill-personal"}>{profile.mode === "demo" ? "Demo data" : "Personal workspace"}</span>
          <span className="section-meta">{profile.mode === "demo" ? "Numbers below are clearly labelled sample records — not connected to your watch." : "Only records you logged or explicitly imported are shown."}</span>
        </div>

        <div className="grid metric-grid" style={{ marginTop: 20 }}>
          <MetricCard label="Steps today" value={todayMetrics.steps.toLocaleString("en-IN")} foot={`${stepPct}% of ${profile.stepGoal.toLocaleString("en-IN")}`} icon={Footprints} progress={stepPct} source={todayMetrics.sources.steps} href="/activity" trend={stepPct >= 75 ? "up" : undefined} />
          <MetricCard label="Active calories" value={todayMetrics.activeCalories.toLocaleString("en-IN")} unit="kcal" foot="Activity estimate" icon={Flame} source={todayMetrics.sources.activeCalories} href="/activity" />
          <MetricCard label="Sleep" value={latestSleep} foot={todayMetrics.sleepMinutes > 0 ? `${sleepPct}% of ${formatMinutes(profile.sleepTargetMin)} target` : "No sleep logged"} icon={Moon} progress={todayMetrics.sleepMinutes > 0 ? sleepPct : undefined} source={sleepSource} href="/sleep" />
          <MetricCard label="Water" value={todayMetrics.waterMl.toLocaleString("en-IN")} unit="ml" foot={`${waterPct}% of your personal target`} icon={Waves} progress={waterPct} source={todayMetrics.sources.waterMl} href="/nutrition" />
        </div>

        <div className="readiness-grid">
          <div className="card readiness-card">
            <div className="chart-title-row">
              <div><div className="eyebrow">Daily readiness</div><div className="chart-subtitle">A personal lifestyle signal, not a medical measurement</div></div>
              <Link href="/health" className="btn btn-quiet">Why this score? <ArrowRight size={12} /></Link>
            </div>
            <div className="readiness-main">
              <div className="readiness-ring" style={{ "--score": `${readiness.score ?? 0}%` } as React.CSSProperties}>
                <div className="readiness-score">{readiness.score !== null ? <><div className="readiness-number">{readiness.score}</div><div className="readiness-outof">OUT OF 100</div></> : <div className="readiness-number" style={{ fontSize: 14 }}>—</div>}</div>
              </div>
              <div className="readiness-copy">
                <div className="readiness-label">{readiness.label}</div>
                <div className="readiness-note">{readiness.score !== null ? `Calculated from ${readiness.availableComponents} available signals. Missing data is excluded, not guessed.` : `${readiness.availableComponents} of 5 signals available. Add sleep, activity or water logs to unlock a transparent score.`}</div>
                <div className="readiness-details">
                  {readiness.components.filter((c) => c.score !== null).slice(0, 3).map((c) => <div className="readiness-line" key={c.key}><span><span className="spark">●</span>{c.label}</span><strong>{c.score}</strong></div>)}
                </div>
              </div>
            </div>
          </div>

          <div className="card card-pad">
            <div className="chart-title-row"><div><div className="chart-title">Sleep rhythm</div><div className="chart-subtitle">Most recent logged night</div></div><Link href="/sleep" className="btn btn-quiet">Details <ArrowRight size={12} /></Link></div>
            {sleep ? <>
              <div className="sleep-summary" style={{ marginTop: 16 }}><div><div className="sleep-big">{formatMinutes(sleep.durationMin)}</div><div className="sleep-goal">{sleep.bedtime.slice(11,16)} bedtime · {sleep.wakeTime.slice(11,16)} wake</div></div><div className="pill-personal">{sleep.quality}/5 self-rated</div></div>
              <div className="sleep-stages">
                {[["Deep", sleep.deepMin, "#9b8cf3"], ["REM", sleep.remMin, "#80b9f0"], ["Light", sleep.lightMin, "#82d5b5"], ["Awake", sleep.awakeMin, "#e3ad70"]].map(([label, min, color]) => <div className="stage-row" key={String(label)}><span>{label}</span><div className="stage-bar"><div className="stage-bar-fill" style={{ width: `${Math.min(100, (Number(min) / Math.max(1, sleep.durationMin)) * 100)}%`, background: String(color) }} /></div><span>{formatMinutes(Number(min))}</span></div>)}
              </div>
            </> : <div className="quiet-empty">No sleep record for today. <Link href="/sleep" style={{ color: "var(--green)" }}>Add a manual log →</Link></div>}
          </div>
        </div>

        <div className="section-head"><h2 className="section-title">Your week, at a glance</h2><Link className="section-meta" href="/activity">View all activity →</Link></div>
        <div className="grid weekly-grid">
          <div className="card card-pad">
            <div className="chart-title-row"><div><div className="chart-title">Steps this week</div><div className="chart-subtitle">Daily movement · goal {profile.stepGoal.toLocaleString("en-IN")}</div></div><DataProvenance source={todayMetrics.sources.steps} /></div>
            <WeekBars data={series7} goal={profile.stepGoal} />
            <div className="weekly-bottom"><span>7-day average</span><strong>{Math.round(series7.filter((d) => d.steps > 0).reduce((a, d) => a + d.steps, 0) / Math.max(1, series7.filter((d) => d.steps > 0).length)).toLocaleString("en-IN")} steps</strong></div>
          </div>
          <div className="card chart-card">
            <div className="chart-title-row"><div><div className="chart-title">Heart rate</div><div className="chart-subtitle">Recorded samples · last 30 days</div></div><Link href="/health" className="btn btn-quiet">Explore</Link></div>
            <div className="chart-wrap"><HeartRateChart data={series30} /></div>
            <div className="source-note"><HeartPulse size={11} /> Device values are estimates; not for diagnosis.</div>
          </div>
          <div className="card card-pad">
            <div className="chart-title-row"><div><div className="chart-title">Today’s nutrition</div><div className="chart-subtitle">{nutrition.mealCount} food entries logged</div></div><Link href="/nutrition" className="btn btn-quiet">Log <ArrowRight size={11} /></Link></div>
            <div style={{ marginTop: 17 }}>
              <div className="metric-value" style={{ fontSize: 23 }}>{Math.round(nutrition.calories).toLocaleString("en-IN")}<span className="metric-unit">kcal</span></div>
              <div className="section-meta" style={{ marginTop: 4 }}>{targets.calories ? `of your ${targets.calories.toLocaleString("en-IN")} kcal target` : "Set a calorie target in settings if useful"}</div>
              {targets.calories && <div className="metric-progress" style={{ marginTop: 9 }}><div className="metric-progress-fill" style={{ width: `${Math.max(0, Math.min(100, caloriesPct ?? 0))}%` }} /></div>}
            </div>
            <div style={{ marginTop: 14 }}>
              {[["Protein", nutrition.proteinG, targets.proteinG, "#b9f77c"], ["Carbs", nutrition.carbsG, targets.carbsG, "#81d6c1"], ["Fat", nutrition.fatG, targets.fatG, "#aa9cf2"], ["Fibre", nutrition.fiberG, targets.fiberG, "#e0b375"]].map(([label, value, target, color]) => <div className="macro-bar" key={String(label)}><div className="macro-top"><span>{label}</span><strong>{Math.round(Number(value))} g{target ? ` / ${Math.round(Number(target))} g` : ""}</strong></div><div className="macro-track"><div className="macro-fill" style={{ width: target ? `${Math.min(100, (Number(value) / Number(target)) * 100)}%` : "0%", background: String(color) }} /></div></div>)}
            </div>
          </div>
        </div>

        <div className="section-head"><h2 className="section-title">Small signals worth noticing</h2><span className="section-meta">Only generated when your records support them</span></div>
        <div className="grid trend-grid">
          <div className="card chart-card">
            <div className="chart-title-row"><div><div className="chart-title">Activity trend</div><div className="chart-subtitle">Steps over 30 days · actual records only</div></div><Link href="/analytics" className="btn btn-quiet">Reports <ArrowRight size={11} /></Link></div>
            <div className="chart-wrap activity-bars-wrap"><StepsChart data={series30} detailed target={profile.stepGoal} /></div>
          </div>
          <div className="card card-pad">
            <div className="chart-title-row"><div><div className="chart-title">Your insights</div><div className="chart-subtitle">Gentle observations, grounded in your logs</div></div><Sparkles size={14} color="#b9f77c" /></div>
            {insights.length ? <div className="insight-list" style={{ marginTop: 13 }}>{insights.map((item) => <Link className="insight" href={item.href ?? "/analytics"} key={item.id}><span className={`insight-dot${item.tone === "attention" ? " attention" : ""}`} /><span><span className="insight-title" style={{ display: "block" }}>{item.title}</span><span className="insight-body" style={{ display: "block" }}>{item.body}</span></span></Link>)}</div> : <div className="quiet-empty">No comparison to share yet. Keep logging — we’ll only call out a pattern when there’s enough data to back it up.</div>}
          </div>
        </div>

        <div className="section-head"><h2 className="section-title">A little consistency goes a long way</h2><Link className="section-meta" href="/habits">Your habits →</Link></div>
        <div className="grid metric-grid">
          {habits.slice(0, 4).map((habit) => {
            const progress = Math.min(100, Math.round((habit.completedThisWeek / habit.targetPerWeek) * 100));
            return <Link href="/habits" className="card metric-card" key={habit.id}><div className="metric-top"><span className="metric-label">{habit.emoji} {habit.title}</span><span className="metric-icon"><Timer size={14} /></span></div><div className="metric-value">{habit.completedThisWeek}<span className="metric-unit">/ {habit.targetPerWeek} this week</span></div><div className="metric-progress"><div className="metric-progress-fill" style={{ width: `${progress}%` }} /></div><div className="metric-foot"><span>{habit.streak > 0 ? <><span className="spark">✦</span>{habit.streak}-day streak</> : "Start a new streak today"}</span><span>{progress}%</span></div></Link>;
          })}
        </div>

        <footer className="page-footer"><span>Kavin Health OS · Built for your own health journey</span><span>{data.sync.mode === "demo" ? "Demo data only · No wearable connected" : `Private local records · ${data.sync.recordCount} health records`}</span></footer>
      </div>
    </AppShell>
  );
}
