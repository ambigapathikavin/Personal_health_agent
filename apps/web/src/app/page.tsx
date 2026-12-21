import { getDashboardData, getProfile } from "@/lib/data";
import { Dashboard } from "@/components/dashboard";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default function Home() {
  const profile = getProfile();
  if (!profile?.onboarded) redirect("/onboarding");
  return <Dashboard data={getDashboardData()} />;
}
