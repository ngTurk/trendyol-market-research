import type { Workbook } from "exceljs";
import { computeChangesAnalysis } from "../../analytics/changes-analysis";

export async function addChangesSheet(workbook: Workbook, analysisRunId: string): Promise<void> {
  const { previousRunId, productChanges, keywordRankChanges } = await computeChangesAnalysis(analysisRunId);

  const sheet = workbook.addWorksheet("08 Changes");

  if (!previousRunId) {
    sheet.addRow(["No previous completed analysis run to compare against — this is the first run."]).font = {
      italic: true,
    };
    return;
  }

  sheet.addRow(["PRODUCT-LEVEL CHANGES (vs. previous analysis run)"]).font = { bold: true, size: 12 };
  const productHeaderRow = sheet.addRow([
    "Product ID",
    "Product Name",
    "Previous Price",
    "Current Price",
    "Price Change",
    "Price Change %",
    "Previous Review Count",
    "Current Review Count",
    "Review Count Change",
    "Previous Rating",
    "Current Rating",
    "New Product In Dataset",
    "No Longer Observed",
  ]);
  productHeaderRow.font = { bold: true };

  for (const row of productChanges) {
    sheet.addRow([
      row.externalProductId,
      row.productName,
      row.previousPrice,
      row.currentPrice,
      row.priceChange,
      row.priceChangePercent,
      row.previousReviewCount,
      row.currentReviewCount,
      row.reviewCountChange,
      row.previousRating,
      row.currentRating,
      row.isNewProduct,
      row.noLongerObserved,
    ]);
  }

  sheet.addRow([]);
  sheet.addRow([]);
  sheet.addRow([
    "KEYWORD-SPECIFIC RANK CHANGES (never compared across different keywords)",
  ]).font = { bold: true, size: 12 };
  const rankHeaderRow = sheet.addRow([
    "Keyword",
    "Product ID",
    "Product Name",
    "Previous Best Rank",
    "Current Best Rank",
    "Rank Change (positive = improved)",
  ]);
  rankHeaderRow.font = { bold: true };

  for (const row of keywordRankChanges) {
    sheet.addRow([
      row.keyword,
      row.externalProductId,
      row.productName,
      row.previousBestRank,
      row.currentBestRank,
      row.rankChange,
    ]);
  }

  sheet.getColumn(2).width = 50;
  sheet.getColumn(3).width = 50;
}
