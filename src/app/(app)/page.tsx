import type { Metadata } from "next";
import { AgentToday } from "@/components/agent-today";
import { ManagerOverview } from "@/components/manager-overview";
import { listDeals, requestTime, requireViewer } from "@/lib/data";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await requireViewer()).role === "manager" ? "Overview" : "Today" };
}

export default async function HomePage() {
  const [viewer, deals] = await Promise.all([requireViewer(), listDeals()]);
  return viewer.role === "manager"
    ? <ManagerOverview deals={deals} now={requestTime()} />
    : <AgentToday viewer={viewer} deals={deals} now={requestTime()} />;
}
