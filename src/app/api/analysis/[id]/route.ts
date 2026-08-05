import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/db/client";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const run = await prisma.analysisRun.findUnique({
    where: { id },
    include: { errors: true },
  });
  if (!run) {
    return NextResponse.json({ error: "Analysis run not found" }, { status: 404 });
  }

  const [logs, keywords, observationCounts] = await Promise.all([
    prisma.analysisLog.findMany({
      where: { analysisRunId: id },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.keyword.findMany({ where: { enabled: true }, orderBy: { createdAt: "asc" } }),
    prisma.searchObservation.groupBy({
      by: ["keywordId"],
      where: { analysisRunId: id },
      _count: { _all: true },
    }),
  ]);

  const observationCountByKeywordId = new Map(observationCounts.map((o) => [o.keywordId, o._count._all]));
  const failedKeywordValues = new Set(run.errors.map((e) => e.keywordValue));

  const keywordProgress = keywords.map((kw) => {
    const collected = observationCountByKeywordId.get(kw.id);
    let status: "done" | "running" | "failed" | "waiting";
    if (failedKeywordValues.has(kw.value)) status = "failed";
    else if (collected != null) status = "done";
    else if (run.currentKeyword === kw.value) status = "running";
    else status = "waiting";

    return {
      keyword: kw.value,
      status,
      collected: collected ?? 0,
      target: kw.maxResults,
    };
  });

  const processedCount = run.successfulKeywords + run.failedKeywords;
  const overallProgressPercent =
    run.keywordCount > 0 ? Math.round((processedCount / run.keywordCount) * 100) : 0;

  return NextResponse.json({
    run,
    logs: logs.reverse(),
    keywordProgress,
    overallProgressPercent,
  });
}
