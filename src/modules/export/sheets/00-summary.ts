import type { Workbook } from "exceljs";
import { prisma } from "../../../lib/db/client";
import { average, compact, max, median, min, percent, round } from "../../analytics/stats";

export async function addSummarySheet(workbook: Workbook, analysisRunId: string): Promise<void> {
  const run = await prisma.analysisRun.findUniqueOrThrow({
    where: { id: analysisRunId },
    include: { errors: true },
  });

  const snapshots = await prisma.productSnapshot.findMany({ where: { analysisRunId } });
  const observations = await prisma.searchObservation.findMany({ where: { analysisRunId } });

  const prices = compact(snapshots.map((s) => s.currentPrice));
  const ratings = compact(snapshots.map((s) => s.rating));
  const productsWithReviews = snapshots.filter((s) => (s.reviewCount ?? 0) > 0).length;
  const sponsoredObservations = observations.filter((o) => o.sponsored === true).length;

  const sheet = workbook.addWorksheet("00 Summary");
  sheet.getColumn(1).width = 32;
  sheet.getColumn(2).width = 24;

  const rows: Array<[string, string | number | null]> = [
    ["Analysis Date", run.startedAt.toISOString().slice(0, 10)],
    ["Status", run.status],
    ["Keywords Analyzed", run.keywordCount],
    ["Successful Keywords", run.successfulKeywords],
    ["Failed Keywords", run.failedKeywords],
    ["Search Result Observations", run.resultCount],
    ["Unique Products", run.uniqueProductCount],
    ["Unique Sellers", run.uniqueSellerCount],
    ["Average Price (TL)", round(average(prices))],
    ["Median Price (TL)", round(median(prices))],
    ["Minimum Price (TL)", min(prices)],
    ["Maximum Price (TL)", max(prices)],
    ["Average Rating", round(average(ratings))],
    ["Total Products With Reviews", productsWithReviews],
    ["Total Sponsored Result Observations", sponsoredObservations],
    ["Sponsored Result Percentage", percent(sponsoredObservations, observations.length)],
  ];

  sheet.addRow(["TRENDYOL MARKET RESEARCH"]);
  sheet.getRow(1).font = { bold: true, size: 14 };
  sheet.addRow([]);
  for (const [label, value] of rows) {
    sheet.addRow([label, value]);
  }

  if (run.errors.length > 0) {
    sheet.addRow([]);
    sheet.addRow(["Failed Keywords (see log for details)"]).font = { bold: true };
    for (const err of run.errors) {
      sheet.addRow([err.keywordValue, err.reason]);
    }
  }

  sheet.addRow([]);
  sheet.addRow([
    "Note: this workbook reports observed market data only — it does not recommend what to sell.",
  ]).font = { italic: true };
}
