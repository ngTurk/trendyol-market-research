import { prisma } from "../../lib/db/client";
import { average, compact, median, percent, round } from "./stats";

export interface PriceBand {
  label: string;
  min: number;
  max: number | null; // null = unbounded
}

export const DEFAULT_PRICE_BANDS: PriceBand[] = [
  { label: "0-299", min: 0, max: 299 },
  { label: "300-499", min: 300, max: 499 },
  { label: "500-699", min: 500, max: 699 },
  { label: "700-999", min: 700, max: 999 },
  { label: "1000-1499", min: 1000, max: 1499 },
  { label: "1500+", min: 1500, max: null },
];

export interface PriceBandRow {
  band: string;
  productCount: number;
  sellerCount: number;
  averageRating: number | null;
  medianRating: number | null;
  averageReviewCount: number | null;
  medianReviewCount: number | null;
  sponsoredPercent: number | null;
}

function bandFor(price: number, bands: PriceBand[]): PriceBand | undefined {
  return bands.find((b) => price >= b.min && (b.max === null || price <= b.max));
}

export async function computePriceAnalysis(
  analysisRunId: string,
  bands: PriceBand[] = DEFAULT_PRICE_BANDS,
): Promise<PriceBandRow[]> {
  const snapshots = await prisma.productSnapshot.findMany({
    where: { analysisRunId },
    include: { product: { select: { sellerId: true } } },
  });

  const observationsByProduct = await prisma.searchObservation.groupBy({
    by: ["productId"],
    where: { analysisRunId, sponsored: true },
    _count: { _all: true },
  });
  const sponsoredProductIds = new Set(observationsByProduct.map((o) => o.productId));

  const rows: PriceBandRow[] = [];
  for (const band of bands) {
    const inBand = snapshots.filter((s) => s.currentPrice != null && bandFor(s.currentPrice, bands) === band);

    const sellerIds = new Set(compact(inBand.map((s) => s.product.sellerId)));
    const ratings = compact(inBand.map((s) => s.rating));
    const reviewCounts = compact(inBand.map((s) => s.reviewCount));
    const sponsoredCount = inBand.filter((s) => sponsoredProductIds.has(s.productId)).length;

    rows.push({
      band: band.label,
      productCount: inBand.length,
      sellerCount: sellerIds.size,
      averageRating: round(average(ratings)),
      medianRating: round(median(ratings)),
      averageReviewCount: round(average(reviewCounts)),
      medianReviewCount: round(median(reviewCounts)),
      sponsoredPercent: percent(sponsoredCount, inBand.length),
    });
  }

  return rows;
}
