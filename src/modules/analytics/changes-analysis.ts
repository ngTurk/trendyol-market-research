import { prisma } from "../../lib/db/client";
import { round } from "./stats";

export interface ProductChangeRow {
  externalProductId: string;
  productName: string;
  previousPrice: number | null;
  currentPrice: number | null;
  priceChange: number | null;
  priceChangePercent: number | null;
  previousReviewCount: number | null;
  currentReviewCount: number | null;
  reviewCountChange: number | null;
  previousRating: number | null;
  currentRating: number | null;
  isNewProduct: boolean;
  noLongerObserved: boolean;
}

export interface KeywordRankChangeRow {
  keyword: string;
  externalProductId: string;
  productName: string;
  previousBestRank: number | null;
  currentBestRank: number | null;
  rankChange: number | null; // positive = moved up (improved)
}

export interface ChangesAnalysis {
  previousRunId: string | null;
  productChanges: ProductChangeRow[];
  keywordRankChanges: KeywordRankChangeRow[];
}

/** Most recent completed run strictly before `analysisRunId`, or null if this is the first run. */
async function findPreviousRun(analysisRunId: string) {
  const current = await prisma.analysisRun.findUniqueOrThrow({ where: { id: analysisRunId } });
  return prisma.analysisRun.findFirst({
    where: {
      startedAt: { lt: current.startedAt },
      status: { in: ["completed", "completed_with_warnings"] },
    },
    orderBy: { startedAt: "desc" },
  });
}

export async function computeChangesAnalysis(analysisRunId: string): Promise<ChangesAnalysis> {
  const previousRun = await findPreviousRun(analysisRunId);
  if (!previousRun) {
    return { previousRunId: null, productChanges: [], keywordRankChanges: [] };
  }

  const [currentSnapshots, previousSnapshots] = await Promise.all([
    prisma.productSnapshot.findMany({
      where: { analysisRunId },
      include: { product: true },
    }),
    prisma.productSnapshot.findMany({
      where: { analysisRunId: previousRun.id },
      include: { product: true },
    }),
  ]);

  const currentByProduct = new Map(currentSnapshots.map((s) => [s.productId, s]));
  const previousByProduct = new Map(previousSnapshots.map((s) => [s.productId, s]));
  const allProductIds = new Set([...currentByProduct.keys(), ...previousByProduct.keys()]);

  const productChanges: ProductChangeRow[] = [];
  for (const productId of allProductIds) {
    const current = currentByProduct.get(productId);
    const previous = previousByProduct.get(productId);
    const product = current?.product ?? previous?.product;
    if (!product) continue;

    const priceChange =
      current?.currentPrice != null && previous?.currentPrice != null
        ? round(current.currentPrice - previous.currentPrice)
        : null;
    const priceChangePercent =
      priceChange != null && previous?.currentPrice
        ? round((priceChange / previous.currentPrice) * 100, 1)
        : null;
    const reviewCountChange =
      current?.reviewCount != null && previous?.reviewCount != null
        ? current.reviewCount - previous.reviewCount
        : null;

    productChanges.push({
      externalProductId: product.externalProductId,
      productName: product.name,
      previousPrice: previous?.currentPrice ?? null,
      currentPrice: current?.currentPrice ?? null,
      priceChange,
      priceChangePercent,
      previousReviewCount: previous?.reviewCount ?? null,
      currentReviewCount: current?.reviewCount ?? null,
      reviewCountChange,
      previousRating: previous?.rating ?? null,
      currentRating: current?.rating ?? null,
      isNewProduct: !previous && !!current,
      noLongerObserved: !current && !!previous,
    });
  }

  // Per-keyword rank comparisons: never diff ranks across different keywords.
  const [currentObs, previousObs] = await Promise.all([
    prisma.searchObservation.findMany({
      where: { analysisRunId },
      include: { keyword: true, product: true },
    }),
    prisma.searchObservation.findMany({
      where: { analysisRunId: previousRun.id },
      include: { keyword: true, product: true },
    }),
  ]);

  function bestRankByKeywordProduct(obsList: typeof currentObs) {
    const map = new Map<string, { rank: number; keywordValue: string; productId: string; productName: string; externalProductId: string }>();
    for (const obs of obsList) {
      const key = `${obs.keywordId}::${obs.productId}`;
      const existing = map.get(key);
      if (!existing || obs.rank < existing.rank) {
        map.set(key, {
          rank: obs.rank,
          keywordValue: obs.keyword.value,
          productId: obs.productId,
          productName: obs.product.name,
          externalProductId: obs.product.externalProductId,
        });
      }
    }
    return map;
  }

  const currentBest = bestRankByKeywordProduct(currentObs);
  const previousBest = bestRankByKeywordProduct(previousObs);
  const allKeys = new Set([...currentBest.keys(), ...previousBest.keys()]);

  const keywordRankChanges: KeywordRankChangeRow[] = [];
  for (const key of allKeys) {
    const current = currentBest.get(key);
    const previous = previousBest.get(key);
    const ref = current ?? previous;
    if (!ref) continue;

    const rankChange =
      current && previous ? previous.rank - current.rank : null; // positive = improved (moved to a lower/better rank number)

    keywordRankChanges.push({
      keyword: ref.keywordValue,
      externalProductId: ref.externalProductId,
      productName: ref.productName,
      previousBestRank: previous?.rank ?? null,
      currentBestRank: current?.rank ?? null,
      rankChange,
    });
  }

  return { previousRunId: previousRun.id, productChanges, keywordRankChanges };
}
