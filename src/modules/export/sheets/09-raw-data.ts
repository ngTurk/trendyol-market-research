import type { Workbook } from "exceljs";
import { prisma } from "../../../lib/db/client";
import { styleHeaderRow } from "./style";

/**
 * Near-raw provider payloads, kept so a future change to normalization or
 * analytics logic can be recomputed without re-collecting from Trendyol
 * (section 22). rawJson is the full product object as returned by the
 * provider at collection time.
 */
export async function addRawDataSheet(workbook: Workbook, analysisRunId: string): Promise<void> {
  const snapshots = await prisma.productSnapshot.findMany({
    where: { analysisRunId },
    include: { product: true },
  });

  const sheet = workbook.addWorksheet("09 Raw Data");
  sheet.columns = [
    { header: "Product ID", key: "productId", width: 14 },
    { header: "Product Name", key: "name", width: 40 },
    { header: "Collected At", key: "collectedAt", width: 20 },
    { header: "Raw Provider JSON", key: "rawJson", width: 100 },
  ];
  styleHeaderRow(sheet);

  for (const snap of snapshots) {
    sheet.addRow({
      productId: snap.product.externalProductId,
      name: snap.product.name,
      collectedAt: snap.collectedAt.toISOString(),
      rawJson: snap.rawJson,
    });
  }
}
