import type { Worksheet } from "exceljs";

export function styleHeaderRow(sheet: Worksheet, rowNumber = 1): void {
  const row = sheet.getRow(rowNumber);
  row.font = { bold: true };
  row.alignment = { vertical: "middle" };
}
