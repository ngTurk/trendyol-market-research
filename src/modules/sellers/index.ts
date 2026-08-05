import { prisma } from "../../lib/db/client";
import type { NormalizedSeller } from "../collector/providers/marketplace-provider";

export async function upsertSeller(externalSellerId: string, resolved: NormalizedSeller | null) {
  return prisma.seller.upsert({
    where: { externalSellerId },
    update: {
      name: resolved?.name ?? undefined,
      officialName: resolved?.officialName ?? undefined,
      url: resolved?.url ?? undefined,
    },
    create: {
      externalSellerId,
      name: resolved?.name ?? null,
      officialName: resolved?.officialName ?? null,
      url: resolved?.url ?? null,
    },
  });
}

export async function recordSellerSnapshot(
  sellerId: string,
  analysisRunId: string,
  rating: number | null,
  productsSeenInAnalysis: number,
) {
  if (rating == null) return null;
  return prisma.sellerSnapshot.create({
    data: { sellerId, analysisRunId, rating, productsSeenInAnalysis },
  });
}
