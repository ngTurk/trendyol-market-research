import type { Workbook } from "exceljs";
import { computeKeywordAnalysis } from "../../analytics/keyword-analysis";
import { styleHeaderRow } from "./style";

export async function addKeywordAnalysisSheet(workbook: Workbook, analysisRunId: string): Promise<void> {
  const rows = await computeKeywordAnalysis(analysisRunId);

  const sheet = workbook.addWorksheet("03 Keyword Analysis");
  sheet.columns = [
    { header: "Keyword", key: "keyword", width: 28 },
    { header: "Products Collected", key: "productsCollected", width: 18 },
    { header: "Unique Products", key: "uniqueProducts", width: 16 },
    { header: "Unique Sellers", key: "uniqueSellers", width: 16 },
    { header: "Average Price", key: "averagePrice", width: 14 },
    { header: "Median Price", key: "medianPrice", width: 14 },
    { header: "Min Price", key: "minPrice", width: 12 },
    { header: "Max Price", key: "maxPrice", width: 12 },
    { header: "Average Rating", key: "averageRating", width: 14 },
    { header: "Median Rating", key: "medianRating", width: 14 },
    { header: "Average Review Count", key: "averageReviewCount", width: 20 },
    { header: "Median Review Count", key: "medianReviewCount", width: 20 },
    { header: "Sponsored Count", key: "sponsoredCount", width: 16 },
    { header: "Sponsored %", key: "sponsoredPercent", width: 14 },
    { header: "Top Seller Concentration %", key: "topSellerConcentrationPercent", width: 24 },
  ];
  styleHeaderRow(sheet);

  for (const row of rows) sheet.addRow(row);
}
