import { prisma } from "../../lib/db/client";
import { DashboardClient } from "./dashboard-client";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [latestRun, recentRuns, enabledKeywordCount] = await Promise.all([
    prisma.analysisRun.findFirst({ orderBy: { startedAt: "desc" } }),
    prisma.analysisRun.findMany({ orderBy: { startedAt: "desc" }, take: 5 }),
    prisma.keyword.count({ where: { enabled: true } }),
  ]);

  return (
    <DashboardClient
      initialLatestRun={latestRun}
      initialRecentRuns={recentRuns}
      enabledKeywordCount={enabledKeywordCount}
    />
  );
}
