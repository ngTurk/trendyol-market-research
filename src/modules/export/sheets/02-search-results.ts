import type { Workbook } from "exceljs";
import { prisma } from "../../../lib/db/client";
import { styleHeaderRow } from "./style";

export async function addSearchResultsSheet(workbook: Workbook, analysisRunId: string): Promise<void> {
  const observations = await prisma.searchObservation.findMany({
    where: { analysisRunId },
    include: { keyword: true, product: { include: { seller: true } } },
    orderBy: [{ keywordId: "asc" }, { rank: "asc" }],
  });

  const sheet = workbook.addWorksheet("02 Search Results");
  sheet.columns = [
    { header: "Keyword", key: "keyword", width: 28 },
    { header: "Product ID", key: "productId", width: 14 },
    { header: "Product Name", key: "name", width: 55 },
    { header: "Seller", key: "seller", width: 22 },
    { header: "Rank", key: "rank", width: 8 },
    { header: "Page", key: "page", width: 8 },
    { header: "Position", key: "position", width: 10 },
    { header: "Sponsored", key: "sponsored", width: 12 },
    { header: "Price", key: "price", width: 12 },
    { header: "Rating", key: "rating", width: 10 },
    { header: "Review Count", key: "reviewCount", width: 14 },
    { header: "Product URL", key: "url", width: 60 },
  ];
  styleHeaderRow(sheet);

  for (const obs of observations) {
    sheet.addRow({
      keyword: obs.keyword.value,
      productId: obs.product.externalProductId,
      name: obs.product.name,
      seller: obs.product.seller?.name ?? obs.product.seller?.externalSellerId ?? null,
      rank: obs.rank,
      page: obs.page,
      position: obs.position,
      sponsored: obs.sponsored,
      price: obs.price,
      rating: obs.rating,
      reviewCount: obs.reviewCount,
      url: obs.product.url,
    });
  }
}
