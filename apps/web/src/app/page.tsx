import { loadDashboardData, loadProfile } from "@/lib/data";
import { Dashboard } from "@/components/dashboard";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Home() {
  const profile = await loadProfile();
  if (!profile?.onboarded) redirect("/onboarding");
  return <Dashboard data={await loadDashboardData()} />;
}
