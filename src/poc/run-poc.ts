/**
 * Phase 0 POC, steps 3-4: persist a real collected dataset to SQLite via
 * Prisma, then generate a minimal (Summary + Products) Excel workbook from
 * it — the first milestone from the plan: "collect a small real dataset,
 * normalize it, save it locally, and generate a valid Excel file."
 *
 * Usage: npx tsx src/poc/run-poc.ts "duvar halısı" 10
 */
import { prisma } from "../lib/db/client.js";
import { TrendyolProvider } from "../modules/collector/providers/trendyol-provider.js";
import { generateExcel } from "../modules/export/excel-generator.js";

async function main() {
  const keywordValue = process.argv[2] ?? "duvar halısı";
  const maxResults = Number(process.argv[3] ?? 10);

  const provider = new TrendyolProvider();

  try {
    const keyword = await prisma.keyword.upsert({
      where: { value: keywordValue },
      update: {},
      create: { value: keywordValue, maxResults },
    });

    const run = await prisma.analysisRun.create({
      data: { status: "running", keywordCount: 1 },
    });

    console.log(`AnalysisRun ${run.id} started for keyword "${keywordValue}"`);

    console.log(`Searching...`);
    const { products, observations } = await provider.searchProducts(keywordValue, maxResults);
    console.log(`Collected ${products.length} products.`);

    const uniqueSellerIds = [
      ...new Set(products.map((p) => p.externalSellerId).filter((id): id is string => !!id)),
    ];
    console.log(`Resolving ${uniqueSellerIds.length} unique sellers...`);

    const sellerByExternalId = new Map<string, { name: string | null; officialName: string | null; score: number | null; url: string | null }>();
    for (const product of products) {
      if (!product.externalSellerId || sellerByExternalId.has(product.externalSellerId)) continue;
      try {
        const seller = await provider.getSellerDetails(product);
        if (seller) {
          sellerByExternalId.set(product.externalSellerId, seller);
          console.log(`  seller ${product.externalSellerId} -> ${seller.name} (score ${seller.score})`);
        } else {
          console.log(`  seller ${product.externalSellerId} -> no data found`);
        }
      } catch (err) {
        console.warn(`  seller ${product.externalSellerId} resolution failed:`, err);
      }
    }

    // Upsert sellers
    const sellerDbIdByExternalId = new Map<string, string>();
    for (const externalSellerId of uniqueSellerIds) {
      const resolved = sellerByExternalId.get(externalSellerId);
      const seller = await prisma.seller.upsert({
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
      sellerDbIdByExternalId.set(externalSellerId, seller.id);

      if (resolved?.score != null) {
        await prisma.sellerSnapshot.create({
          data: {
            sellerId: seller.id,
            analysisRunId: run.id,
            rating: resolved.score,
            productsSeenInAnalysis: products.filter((p) => p.externalSellerId === externalSellerId).length,
          },
        });
      }
    }

    // Upsert products + snapshots + observations
    let observationCount = 0;
    for (const product of products) {
      const sellerDbId = product.externalSellerId
        ? sellerDbIdByExternalId.get(product.externalSellerId)
        : undefined;

      const dbProduct = await prisma.product.upsert({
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

      const productObservations = observations.filter(
        (o) => o.externalProductId === product.externalProductId,
      );
      const bestRank = Math.min(...productObservations.map((o) => o.rank));

      await prisma.productSnapshot.create({
        data: {
          productId: dbProduct.id,
          analysisRunId: run.id,
          currentPrice: product.currentPrice,
          originalPrice: product.originalPrice,
          discountPercent: product.discountPercent,
          rating: product.rating,
          reviewCount: product.reviewCount,
          variantCount: product.variantCount,
          sponsoredCount: product.sponsored ? 1 : 0,
          bestRank,
          keywordAppearances: 1,
          mainImageUrl: product.mainImageUrl,
          rawJson: JSON.stringify(product.raw),
        },
      });

      for (const obs of productObservations) {
        await prisma.searchObservation.create({
          data: {
            analysisRunId: run.id,
            keywordId: keyword.id,
            productId: dbProduct.id,
            rank: obs.rank,
            page: obs.page,
            position: obs.position,
            sponsored: product.sponsored,
            price: product.currentPrice,
            rating: product.rating,
            reviewCount: product.reviewCount,
          },
        });
        observationCount++;
      }
    }

    const outputPath = `exports/trendyol-market-analysis-poc-${new Date().toISOString().slice(0, 10)}.xlsx`;

    await prisma.analysisRun.update({
      where: { id: run.id },
      data: {
        status: "completed",
        completedAt: new Date(),
        successfulKeywords: 1,
        resultCount: observationCount,
        uniqueProductCount: products.length,
        uniqueSellerCount: uniqueSellerIds.length,
        excelPath: outputPath,
      },
    });

    await prisma.keyword.update({
      where: { id: keyword.id },
      data: { lastAnalyzedAt: new Date() },
    });

    console.log(`Generating Excel at ${outputPath}...`);
    const fs = await import("node:fs/promises");
    await fs.mkdir("exports", { recursive: true });
    await generateExcel(run.id, outputPath);

    console.log(`\nDone. AnalysisRun ${run.id}:`);
    console.log(`  ${products.length} unique products, ${uniqueSellerIds.length} unique sellers, ${observationCount} observations`);
    console.log(`  Excel: ${outputPath}`);
  } finally {
    await provider.close();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("POC RUN FAILED:", err);
  process.exit(1);
});
