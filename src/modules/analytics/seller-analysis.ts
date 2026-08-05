import { prisma } from "../../lib/db/client";
import { average, compact, median, round } from "./stats";

export interface SellerAnalysisRow {
  externalSellerId: string;
  sellerName: string | null;
  productsSeenInAnalysis: number;
  keywordsAppearedIn: number;
  totalSearchAppearances: number;
  top10Appearances: number;
  top20Appearances: number;
  averageRank: number | null;
  bestRank: number | null;
  averagePrice: number | null;
  medianPrice: number | null;
  averageRating: number | null;
  totalReviewCountAcrossSeenProducts: number;
  sellerUrl: string | null;
}

export async function computeSellerAnalysis(analysisRunId: string): Promise<SellerAnalysisRow[]> {
  const observations = await prisma.searchObservation.findMany({
    where: { analysisRunId },
    include: { product: { include: { seller: true } }, keyword: true },
  });

  const snapshots = await prisma.productSnapshot.findMany({
    where: { analysisRunId },
    include: { product: { include: { seller: true } } },
  });

  const bySeller = new Map<string, typeof observations>();
  for (const obs of observations) {
    const sellerId = obs.product.sellerId;
    if (!sellerId) continue;
    const list = bySeller.get(sellerId) ?? [];
    list.push(obs);
    bySeller.set(sellerId, list);
  }

  const snapshotsBySeller = new Map<string, typeof snapshots>();
  for (const snap of snapshots) {
    const sellerId = snap.product.sellerId;
    if (!sellerId) continue;
    const list = snapshotsBySeller.get(sellerId) ?? [];
    list.push(snap);
    snapshotsBySeller.set(sellerId, list);
  }

  const rows: SellerAnalysisRow[] = [];
  for (const [sellerDbId, obsList] of bySeller) {
    const seller = obsList[0]?.product.seller;
    const sellerSnapshots = snapshotsBySeller.get(sellerDbId) ?? [];

    const uniqueProductIds = new Set(obsList.map((o) => o.productId));
    const uniqueKeywordIds = new Set(obsList.map((o) => o.keywordId));
    const ranks = obsList.map((o) => o.rank);
    const prices = compact(sellerSnapshots.map((s) => s.currentPrice));
    const ratings = compact(sellerSnapshots.map((s) => s.rating));
    const reviewCounts = compact(sellerSnapshots.map((s) => s.reviewCount));

    rows.push({
      externalSellerId: seller?.externalSellerId ?? "unknown",
      sellerName: seller?.name ?? null,
      productsSeenInAnalysis: uniqueProductIds.size,
      keywordsAppearedIn: uniqueKeywordIds.size,
      totalSearchAppearances: obsList.length,
      top10Appearances: obsList.filter((o) => o.rank <= 10).length,
      top20Appearances: obsList.filter((o) => o.rank <= 20).length,
      averageRank: round(average(ranks), 1),
      bestRank: ranks.length ? Math.min(...ranks) : null,
      averagePrice: round(average(prices)),
      medianPrice: round(median(prices)),
      averageRating: round(average(ratings)),
      totalReviewCountAcrossSeenProducts: reviewCounts.reduce((a, b) => a + b, 0),
      sellerUrl: seller?.url ?? null,
    });
  }

  return rows.sort((a, b) => b.totalSearchAppearances - a.totalSearchAppearances);
}
