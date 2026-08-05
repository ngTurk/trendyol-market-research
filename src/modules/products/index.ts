import { prisma } from "../../lib/db/client";
import type { NormalizedProduct } from "../collector/normalizers/normalize-product";

export async function upsertProduct(product: NormalizedProduct, sellerDbId: string | undefined) {
  return prisma.product.upsert({
    where: { externalProductId: product.externalProductId },
    update: {
      name: product.name,
      url: product.url,
      brand: product.brand,
      categoryId: product.categoryId,
      categoryName: product.categoryName,
      sellerId: sellerDbId,
    },
    create: {
      externalProductId: product.externalProductId,
      name: product.name,
      url: product.url,
      brand: product.brand,
      categoryId: product.categoryId,
      categoryName: product.categoryName,
      sellerId: sellerDbId,
    },
  });
}

export async function recordProductSnapshot(params: {
  productDbId: string;
  analysisRunId: string;
  product: NormalizedProduct;
  bestRank: number;
  keywordAppearances: number;
  sponsoredCount: number;
}) {
  const { productDbId, analysisRunId, product, bestRank, keywordAppearances, sponsoredCount } = params;
  return prisma.productSnapshot.create({
    data: {
      productId: productDbId,
      analysisRunId,
      currentPrice: product.currentPrice,
      originalPrice: product.originalPrice,
      discountPercent: product.discountPercent,
      rating: product.rating,
      reviewCount: product.reviewCount,
      variantCount: product.variantCount,
      sponsoredCount,
      bestRank,
      keywordAppearances,
      mainImageUrl: product.mainImageUrl,
      rawJson: JSON.stringify(product.raw),
    },
  });
}
