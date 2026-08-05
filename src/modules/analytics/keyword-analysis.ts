import { prisma } from "../../lib/db/client";
import { average, compact, max, median, min, percent, round } from "./stats";

export interface KeywordAnalysisRow {
  keyword: string;
  productsCollected: number;
  uniqueProducts: number;
  uniqueSellers: number;
  averagePrice: number | null;
  medianPrice: number | null;
  minPrice: number | null;
  maxPrice: number | null;
  averageRating: number | null;
  medianRating: number | null;
  averageReviewCount: number | null;
  medianReviewCount: number | null;
  sponsoredCount: number;
  sponsoredPercent: number | null;
  topSellerConcentrationPercent: number | null;
}

export async function computeKeywordAnalysis(analysisRunId: string): Promise<KeywordAnalysisRow[]> {
  const observations = await prisma.searchObservation.findMany({
    where: { analysisRunId },
    include: { keyword: true, product: { select: { sellerId: true } } },
  });

  const byKeyword = new Map<string, typeof observations>();
  for (const obs of observations) {
    const list = byKeyword.get(obs.keyword.value) ?? [];
    list.push(obs);
    byKeyword.set(obs.keyword.value, list);
  }

  const rows: KeywordAnalysisRow[] = [];
  for (const [keywordValue, obsList] of byKeyword) {
    const uniqueProductIds = new Set(obsList.map((o) => o.productId));
    const sellerIds = compact(obsList.map((o) => o.product.sellerId));
    const uniqueSellerIds = new Set(sellerIds);

    const prices = compact(obsList.map((o) => o.price));
    const ratings = compact(obsList.map((o) => o.rating));
    const reviewCounts = compact(obsList.map((o) => o.reviewCount));
    const sponsoredCount = obsList.filter((o) => o.sponsored === true).length;

    const sellerCounts = new Map<string, number>();
    for (const sellerId of sellerIds) {
      sellerCounts.set(sellerId, (sellerCounts.get(sellerId) ?? 0) + 1);
    }
    const topSellerCount = sellerCounts.size ? Math.max(...sellerCounts.values()) : 0;

    rows.push({
      keyword: keywordValue,
      productsCollected: obsList.length,
      uniqueProducts: uniqueProductIds.size,
      uniqueSellers: uniqueSellerIds.size,
      averagePrice: round(average(prices)),
      medianPrice: round(median(prices)),
      minPrice: min(prices),
      maxPrice: max(prices),
      averageRating: round(average(ratings)),
      medianRating: round(median(ratings)),
      averageReviewCount: round(average(reviewCounts)),
      medianReviewCount: round(median(reviewCounts)),
      sponsoredCount,
      sponsoredPercent: percent(sponsoredCount, obsList.length),
      topSellerConcentrationPercent: percent(topSellerCount, obsList.length),
    });
  }

  return rows.sort((a, b) => a.keyword.localeCompare(b.keyword));
}
