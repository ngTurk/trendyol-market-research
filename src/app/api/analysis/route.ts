import { NextResponse } from "next/server";
import { prisma } from "../../../lib/db/client";
import { createAnalysisRun, executeAnalysis } from "../../../modules/analysis/analysis-runner";

export async function GET() {
  const runs = await prisma.analysisRun.findMany({
    orderBy: { startedAt: "desc" },
    take: 50,
  });
  return NextResponse.json({ runs });
}

export async function POST() {
  const existingRunning = await prisma.analysisRun.findFirst({ where: { status: "running" } });
  if (existingRunning) {
    return NextResponse.json(
      { error: "An analysis is already running.", runId: existingRunning.id },
      { status: 409 },
    );
  }

  let run;
  try {
    run = await createAnalysisRun();
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }

  // Fire-and-forget: the run continues in this Node process after the
  // response is sent. The dashboard polls GET /api/analysis/[id] for
  // progress. A full run can take 30-90+ minutes (see plan) since
  // collection is browser-navigation-based, not raw HTTP.
  executeAnalysis(run.id).catch((err) => {
    console.error(`Analysis run ${run.id} failed:`, err);
  });

  return NextResponse.json({ runId: run.id }, { status: 202 });
}
