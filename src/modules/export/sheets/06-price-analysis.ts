import type { Workbook } from "exceljs";
import { computePriceAnalysis } from "../../analytics/price-analysis";
import { styleHeaderRow } from "./style";

export async function addPriceAnalysisSheet(workbook: Workbook, analysisRunId: string): Promise<void> {
  const rows = await computePriceAnalysis(analysisRunId);

  const sheet = workbook.addWorksheet("06 Price Analysis");
  sheet.columns = [
    { header: "Price Band (TL)", key: "band", width: 16 },
    { header: "Product Count", key: "productCount", width: 16 },
    { header: "Seller Count", key: "sellerCount", width: 14 },
    { header: "Average Rating", key: "averageRating", width: 16 },
    { header: "Median Rating", key: "medianRating", width: 16 },
    { header: "Average Review Count", key: "averageReviewCount", width: 20 },
    { header: "Median Review Count", key: "medianReviewCount", width: 20 },
    { header: "Sponsored %", key: "sponsoredPercent", width: 14 },
  ];
  styleHeaderRow(sheet);

  for (const row of rows) sheet.addRow(row);
}
