import ExcelJS from "exceljs";
import { addSummarySheet } from "./sheets/00-summary";
import { addProductsSheet } from "./sheets/01-products";
import { addSearchResultsSheet } from "./sheets/02-search-results";
import { addKeywordAnalysisSheet } from "./sheets/03-keyword-analysis";
import { addSellersSheet } from "./sheets/04-sellers";
import { addTopProductsSheet } from "./sheets/05-top-products";
import { addPriceAnalysisSheet } from "./sheets/06-price-analysis";
import { addThemesSheet } from "./sheets/07-themes";
import { addChangesSheet } from "./sheets/08-changes";
import { addRawDataSheet } from "./sheets/09-raw-data";

export async function generateExcel(analysisRunId: string, outputPath: string): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Trendyol Market Research Tool";
  workbook.created = new Date();

  await addSummarySheet(workbook, analysisRunId);
  await addProductsSheet(workbook, analysisRunId);
  await addSearchResultsSheet(workbook, analysisRunId);
  await addKeywordAnalysisSheet(workbook, analysisRunId);
  await addSellersSheet(workbook, analysisRunId);
  await addTopProductsSheet(workbook, analysisRunId);
  await addPriceAnalysisSheet(workbook, analysisRunId);
  await addThemesSheet(workbook, analysisRunId);
  await addChangesSheet(workbook, analysisRunId);
  await addRawDataSheet(workbook, analysisRunId);

  await workbook.xlsx.writeFile(outputPath);
}
