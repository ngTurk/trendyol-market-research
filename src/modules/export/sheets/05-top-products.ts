import type { Workbook, Worksheet } from "exceljs";
import { prisma } from "../../../lib/db/client";

const MIN_REVIEWS_FOR_RATING_RANKING = 10;
const TOP_N = 15;

interface RankableSnapshot {
  externalProductId: string;
  name: string;
  sellerName: string | null;
  currentPrice: number | null;
  rating: number | null;
  reviewCount: number | null;
  bestRank: number | null;
  keywordAppearances: number;
  sponsoredCount: number;
}

function addSection(
  sheet: Worksheet,
  title: string,
  columns: string[],
  rows: Array<Array<string | number | null>>,
) {
  const titleRow = sheet.addRow([title]);
  titleRow.font = { bold: true, size: 12 };
  const headerRow = sheet.addRow(columns);
  headerRow.font = { bold: true };
  for (const row of rows) sheet.addRow(row);
  sheet.addRow([]);
}

export async function addTopProductsSheet(workbook: Workbook, analysisRunId: string): Promise<void> {
  const snapshots = await prisma.productSnapshot.findMany({
    where: { analysisRunId },
    include: { product: { include: { seller: true } } },
  });

  const rankable: RankableSnapshot[] = snapshots.map((s) => ({
    externalProductId: s.product.externalProductId,
    name: s.product.name,
    sellerName: s.product.seller?.name ?? s.product.seller?.externalSellerId ?? null,
    currentPrice: s.currentPrice,
    rating: s.rating,
    reviewCount: s.reviewCount,
    bestRank: s.bestRank,
    keywordAppearances: s.keywordAppearances,
    sponsoredCount: s.sponsoredCount,
  }));

  const sheet = workbook.addWorksheet("05 Top Products");
  sheet.getColumn(1).width = 50;
  for (let i = 2; i <= 6; i++) sheet.getColumn(i).width = 20;

  sheet.addRow(["OBJECTIVE MARKET RANKINGS — descriptive only, not selling recommendations"]).font = {
    bold: true,
    size: 13,
  };
  sheet.addRow([]);

  const toRow = (s: RankableSnapshot, metric: string | number | null) => [
    s.name,
    s.sellerName,
    s.currentPrice,
    s.rating,
    s.reviewCount,
    metric,
  ];

  addSection(
    sheet,
    "Most Reviewed",
    ["Product", "Seller", "Price", "Rating", "Review Count", "—"],
    [...rankable]
      .sort((a, b) => (b.reviewCount ?? 0) - (a.reviewCount ?? 0))
      .slice(0, TOP_N)
      .map((s) => toRow(s, null)),
  );

  addSection(
    sheet,
    `Highest Rated (min ${MIN_REVIEWS_FOR_RATING_RANKING} reviews)`,
    ["Product", "Seller", "Price", "Rating", "Review Count", "—"],
    [...rankable]
      .filter((s) => (s.reviewCount ?? 0) >= MIN_REVIEWS_FOR_RATING_RANKING)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
      .slice(0, TOP_N)
      .map((s) => toRow(s, null)),
  );

  addSection(
    sheet,
    "Most Search-Visible (best search rank)",
    ["Product", "Seller", "Price", "Rating", "Review Count", "Best Rank"],
    [...rankable]
      .filter((s) => s.bestRank != null)
      .sort((a, b) => (a.bestRank ?? Infinity) - (b.bestRank ?? Infinity))
      .slice(0, TOP_N)
      .map((s) => toRow(s, s.bestRank)),
  );

  addSection(
    sheet,
    "Appears Across Most Keywords",
    ["Product", "Seller", "Price", "Rating", "Review Count", "Keyword Appearances"],
    [...rankable]
      .sort((a, b) => b.keywordAppearances - a.keywordAppearances)
      .slice(0, TOP_N)
      .map((s) => toRow(s, s.keywordAppearances)),
  );

  addSection(
    sheet,
    "Most Sponsored Appearances",
    ["Product", "Seller", "Price", "Rating", "Review Count", "Sponsored Appearances"],
    [...rankable]
      .filter((s) => s.sponsoredCount > 0)
      .sort((a, b) => b.sponsoredCount - a.sponsoredCount)
      .slice(0, TOP_N)
      .map((s) => toRow(s, s.sponsoredCount)),
  );

  addSection(
    sheet,
    `Highest Priced With Strong Engagement (min ${MIN_REVIEWS_FOR_RATING_RANKING} reviews)`,
    ["Product", "Seller", "Price", "Rating", "Review Count", "—"],
    [...rankable]
      .filter((s) => (s.reviewCount ?? 0) >= MIN_REVIEWS_FOR_RATING_RANKING && s.currentPrice != null)
      .sort((a, b) => (b.currentPrice ?? 0) - (a.currentPrice ?? 0))
      .slice(0, TOP_N)
      .map((s) => toRow(s, null)),
  );
}
