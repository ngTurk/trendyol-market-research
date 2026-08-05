import type { Workbook } from "exceljs";
import { prisma } from "../../../lib/db/client";
import { isAiClassificationEnabled } from "../../classification/ai-classifier";
import { average, compact, median, percent, round } from "../../analytics/stats";
import { styleHeaderRow } from "./style";

export async function addThemesSheet(workbook: Workbook, analysisRunId: string): Promise<void> {
  const sheet = workbook.addWorksheet("07 Themes");

  if (!isAiClassificationEnabled()) {
    sheet.addRow(["AI classification is not configured (no AI_API_KEY set)."]).font = { italic: true };
    sheet.addRow(["Set AI_PROVIDER / AI_API_KEY / AI_MODEL to enable theme classification."]).font = {
      italic: true,
    };
    return;
  }

  const snapshots = await prisma.productSnapshot.findMany({
    where: { analysisRunId },
    include: { product: { include: { classification: true, seller: true } } },
  });

  type Row = (typeof snapshots)[number];
  const byThemeKey = new Map<string, Row[]>();
  for (const snap of snapshots) {
    const c = snap.product.classification;
    if (!c) continue;
    const key = `${c.theme ?? "Unclassified"}::${c.subtheme ?? ""}`;
    const list = byThemeKey.get(key) ?? [];
    list.push(snap);
    byThemeKey.set(key, list);
  }

  const observations = await prisma.searchObservation.findMany({
    where: { analysisRunId, sponsored: true },
    select: { productId: true },
  });
  const sponsoredProductIds = new Set(observations.map((o) => o.productId));

  sheet.columns = [
    { header: "Theme", key: "theme", width: 22 },
    { header: "Subtheme", key: "subtheme", width: 22 },
    { header: "Product Count", key: "productCount", width: 16 },
    { header: "Seller Count", key: "sellerCount", width: 14 },
    { header: "Average Price", key: "averagePrice", width: 14 },
    { header: "Median Price", key: "medianPrice", width: 14 },
    { header: "Average Rating", key: "averageRating", width: 16 },
    { header: "Median Review Count", key: "medianReviewCount", width: 20 },
    { header: "Sponsored %", key: "sponsoredPercent", width: 14 },
    { header: "Example Products", key: "exampleProducts", width: 60 },
  ];
  styleHeaderRow(sheet);

  for (const [key, rows] of byThemeKey) {
    const [theme, subtheme] = key.split("::");
    const prices = compact(rows.map((r) => r.currentPrice));
    const ratings = compact(rows.map((r) => r.rating));
    const reviewCounts = compact(rows.map((r) => r.reviewCount));
    const sellerIds = new Set(compact(rows.map((r) => r.product.sellerId)));
    const sponsoredCount = rows.filter((r) => sponsoredProductIds.has(r.productId)).length;

    sheet.addRow({
      theme,
      subtheme: subtheme || null,
      productCount: rows.length,
      sellerCount: sellerIds.size,
      averagePrice: round(average(prices)),
      medianPrice: round(median(prices)),
      averageRating: round(average(ratings)),
      medianReviewCount: round(median(reviewCounts)),
      sponsoredPercent: percent(sponsoredCount, rows.length),
      exampleProducts: rows.slice(0, 3).map((r) => r.product.name).join(" | "),
    });
  }

  sheet.addRow([]);
  sheet.addRow([
    "AI-derived classification — kept separate from raw scraped facts (see classificationSource on each product).",
  ]).font = { italic: true };
}
