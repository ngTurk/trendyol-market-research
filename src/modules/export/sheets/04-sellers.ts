import type { Workbook } from "exceljs";
import { computeSellerAnalysis } from "../../analytics/seller-analysis";
import { styleHeaderRow } from "./style";

export async function addSellersSheet(workbook: Workbook, analysisRunId: string): Promise<void> {
  const rows = await computeSellerAnalysis(analysisRunId);

  const sheet = workbook.addWorksheet("04 Sellers");
  sheet.columns = [
    { header: "Seller ID", key: "externalSellerId", width: 14 },
    { header: "Seller Name", key: "sellerName", width: 24 },
    // Explicitly not "Products Seen" — we only collected what appeared in
    // this analysis, not the seller's full catalog (brief section 17).
    { header: "Products Seen In Analysis", key: "productsSeenInAnalysis", width: 24 },
    { header: "Keywords Appeared In", key: "keywordsAppearedIn", width: 20 },
    { header: "Total Search Appearances", key: "totalSearchAppearances", width: 22 },
    { header: "Top 10 Appearances", key: "top10Appearances", width: 18 },
    { header: "Top 20 Appearances", key: "top20Appearances", width: 18 },
    { header: "Average Rank", key: "averageRank", width: 14 },
    { header: "Best Rank", key: "bestRank", width: 12 },
    { header: "Average Price", key: "averagePrice", width: 14 },
    { header: "Median Price", key: "medianPrice", width: 14 },
    { header: "Average Rating", key: "averageRating", width: 14 },
    { header: "Total Review Count Across Seen Products", key: "totalReviewCountAcrossSeenProducts", width: 30 },
    { header: "Seller URL", key: "sellerUrl", width: 50 },
  ];
  styleHeaderRow(sheet);

  for (const row of rows) sheet.addRow(row);
}
