import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "../../../../../lib/db/client";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const run = await prisma.analysisRun.findUnique({ where: { id } });
  if (!run?.excelPath) {
    return NextResponse.json({ error: "No Excel file available for this run." }, { status: 404 });
  }

  const buffer = await readFile(run.excelPath);
  const filename = path.basename(run.excelPath);

  return new NextResponse(buffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
