import { chromium } from "playwright";
import { existsSync } from "node:fs";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const executablePath = process.env.BROWSER_PATH ?? (existsSync(edgePath) ? edgePath : undefined);
const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), headless: true, args: ["--no-sandbox", "--disable-gpu"] });
const errors = [];
const results = [];

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });
  page.on("pageerror", (error) => errors.push(`${page.url()}: ${error.message}`));
  const routes = [
    ["/", "A little more"],
    ["/activity", "Activity, in"],
    ["/health", "Your body"],
    ["/sleep", "A softer landing"],
    ["/nutrition", "Nourishment that"],
    ["/workouts", "Strength, skill"],
    ["/coach", "Your coach, with"],
    ["/analytics", "See the shape"],
    ["/habits", "Build a rhythm"],
    ["/settings", "Make this space"],
  ];

  for (const [route, expected] of routes) {
    const response = await page.goto(`${base}${route}`, { waitUntil: "networkidle", timeout: 30000 });
    const text = await page.locator("body").innerText();
    const passed = response?.status() === 200 && text.includes(expected);
    results.push({ route, status: response?.status(), expected, passed });
    if (!passed) throw new Error(`Route failed: ${route} (HTTP ${response?.status()}, expected text "${expected}")`);
  }

  await page.goto(`${base}/activity`, { waitUntil: "networkidle" });
  const activityText = await page.locator("body").innerText();
  const sevenDayWindow = !/\b8 of 7 days with records\b/.test(activityText);
  results.push({ route: "seven-day activity window", passed: sevenDayWindow });
  if (!sevenDayWindow) throw new Error("Activity window contains more than seven days.");

  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  const targetProgressIsHonest = (await page.locator("body").innerText()).includes("113% of 9,000");
  results.push({ route: "over-goal percentage remains truthful", passed: targetProgressIsHonest });
  if (!targetProgressIsHonest) throw new Error("Dashboard clipped an over-target percentage instead of reporting the actual value.");

  await page.goto(`${base}/analytics`, { waitUntil: "networkidle" });
  const chartState = await page.evaluate(() => ({
    rendered: [...document.querySelectorAll(".recharts-responsive-container")].filter((chart) => chart.clientWidth > 0 && chart.clientHeight > 0 && chart.querySelector("svg")).length,
    personalizedGoal: document.body.innerText.includes("YOUR GOAL"),
  }));
  const analyticsPassed = chartState.rendered >= 2 && chartState.personalizedGoal;
  results.push({ route: "analytics charts and personal goal", ...chartState, passed: analyticsPassed });
  if (!analyticsPassed) throw new Error(`Analytics charts or personalized goal line missing: ${JSON.stringify(chartState)}`);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/`, { waitUntil: "networkidle" });
  const mobileNav = await page.getByRole("navigation", { name: "Mobile navigation" }).isVisible();
  const mobileLayout = await page.evaluate(() => ({ viewport: innerWidth, content: document.documentElement.scrollWidth }));
  const noHorizontalOverflow = mobileLayout.content <= mobileLayout.viewport;
  results.push({ route: "mobile navigation and layout", ...mobileLayout, passed: mobileNav && noHorizontalOverflow });
  if (!mobileNav || !noHorizontalOverflow) throw new Error(`Mobile layout failed: navigation=${mobileNav}, widths=${JSON.stringify(mobileLayout)}`);

  const manifest = await page.request.get(`${base}/manifest.webmanifest`);
  const parsedManifest = await manifest.json();
  results.push({ route: "PWA manifest", status: manifest.status(), passed: manifest.ok() && parsedManifest.name === "Kavin Health OS" });
  if (!manifest.ok()) throw new Error("PWA manifest did not load.");

  const backup = await page.request.get(`${base}/api/export`);
  const backupBody = await backup.json();
  results.push({ route: "private-data export API (local)", status: backup.status(), passed: backup.ok() && Array.isArray(backupBody.healthRecords) });
  if (!backup.ok()) throw new Error("Local export endpoint failed.");

  if (errors.length) throw new Error(errors.join("\n"));
  console.log(JSON.stringify({ passed: results.filter((r) => r.passed).length, total: results.length, results }, null, 2));
} finally {
  await browser.close();
}
