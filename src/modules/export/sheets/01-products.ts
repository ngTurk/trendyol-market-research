import type { Workbook } from "exceljs";
import { prisma } from "../../../lib/db/client";
import { styleHeaderRow } from "./style";

export async function addProductsSheet(workbook: Workbook, analysisRunId: string): Promise<void> {
  const snapshots = await prisma.productSnapshot.findMany({
    where: { analysisRunId },
    include: { product: { include: { seller: true, classification: true } } },
    orderBy: { bestRank: "asc" },
  });

  const sheet = workbook.addWorksheet("01 Products");
  sheet.columns = [
    { header: "Product ID", key: "productId", width: 14 },
    { header: "Product Name", key: "name", width: 55 },
    { header: "Brand", key: "brand", width: 18 },
    { header: "Category", key: "category", width: 20 },
    { header: "Seller", key: "seller", width: 22 },
    { header: "Current Price", key: "currentPrice", width: 14 },
    { header: "Original Price", key: "originalPrice", width: 14 },
    { header: "Discount %", key: "discountPercent", width: 12 },
    { header: "Rating", key: "rating", width: 10 },
    { header: "Review Count", key: "reviewCount", width: 14 },
    { header: "Favorite Count", key: "favoriteCount", width: 14 },
    { header: "Variant Count", key: "variantCount", width: 14 },
    { header: "Sizes", key: "sizes", width: 14 },
    { header: "Personalized (AI classified)", key: "personalized", width: 20 },
    { header: "Sponsored Appearances", key: "sponsoredAppearances", width: 18 },
    { header: "Best Search Rank", key: "bestRank", width: 16 },
    { header: "Number of Keywords Appeared In", key: "keywordAppearances", width: 28 },
    { header: "Product URL", key: "url", width: 60 },
    { header: "Main Image URL", key: "mainImageUrl", width: 60 },
    { header: "Collected At", key: "collectedAt", width: 20 },
  ];
  styleHeaderRow(sheet);

  for (const snap of snapshots) {
    sheet.addRow({
      productId: snap.product.externalProductId,
      name: snap.product.name,
      brand: snap.product.brand,
      category: snap.product.categoryName,
      seller: snap.product.seller?.name ?? snap.product.seller?.externalSellerId ?? null,
      currentPrice: snap.currentPrice,
      originalPrice: snap.originalPrice,
      discountPercent: snap.discountPercent,
      rating: snap.rating,
      reviewCount: snap.reviewCount,
      favoriteCount: snap.favoriteCount, // not reliably available from Trendyol — null unless confirmed
      variantCount: snap.variantCount,
      sizes: null, // full size list only on PDP — not collected in V1, see plan matrix
      personalized: snap.product.classification?.personalized ?? null,
      sponsoredAppearances: snap.sponsoredCount,
      bestRank: snap.bestRank,
      keywordAppearances: snap.keywordAppearances,
      url: snap.product.url,
      mainImageUrl: snap.mainImageUrl,
      collectedAt: snap.collectedAt.toISOString(),
    });
  }
}
