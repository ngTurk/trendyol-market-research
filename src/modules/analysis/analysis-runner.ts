import { prisma } from "../../lib/db/client";
import { config } from "../../lib/config/index";
import { RunLogger } from "../../lib/logger/index";
import { listEnabledKeywords } from "../keywords/index";
import { TrendyolProvider } from "../collector/providers/trendyol-provider";
import type { NormalizedProduct } from "../collector/normalizers/normalize-product";
import { upsertProduct, recordProductSnapshot } from "../products/index";
import { upsertSeller, recordSellerSnapshot } from "../sellers/index";
import { generateExcel } from "../export/excel-generator";
import path from "node:path";
import { mkdir } from "node:fs/promises";

interface TrackedProduct {
  normalized: NormalizedProduct;
  dbId: string;
  bestRank: number;
  keywordAppearances: number;
  sponsoredCount: number;
  sellerCount: number; // observations where this product carried a sponsored flag, tracked separately from seller
}

export interface RunAnalysisOptions {
  headless?: boolean;
}

/** Creates the AnalysisRun row synchronously so callers (e.g. an API route)
 * can return a runId immediately, then pass it to executeAnalysis() without
 * awaiting — the run continues in the background. */
export async function createAnalysisRun() {
  const keywords = await listEnabledKeywords();
  if (keywords.length === 0) {
    throw new Error("No enabled keywords to analyze. Add or enable at least one keyword first.");
  }
  return prisma.analysisRun.create({
    data: { status: "running", keywordCount: keywords.length },
  });
}

export async function runAnalysis(options: RunAnalysisOptions = {}): Promise<{ runId: string; excelPath: string }> {
  const run = await createAnalysisRun();
  return executeAnalysis(run.id, options);
}

export async function executeAnalysis(
  runId: string,
  options: RunAnalysisOptions = {},
): Promise<{ runId: string; excelPath: string }> {
  const run = await prisma.analysisRun.findUniqueOrThrow({ where: { id: runId } });
  const keywords = await listEnabledKeywords();
  const logger = new RunLogger(run.id);
  await logger.info(`Analysis started with ${keywords.length} enabled keywords.`);

  const provider = new TrendyolProvider({ headless: options.headless });
  const trackedProducts = new Map<string, TrackedProduct>();
  const sellerDbIdByExternalId = new Map<string, string>();
  let successfulKeywords = 0;
  let failedKeywords = 0;
  let observationCount = 0;

  try {
    for (const keyword of keywords) {
      try {
        await prisma.analysisRun.update({ where: { id: run.id }, data: { currentKeyword: keyword.value } });
        await logger.info(`Searching "${keyword.value}" (target ${keyword.maxResults} results)...`);
        const { products, observations } = await provider.searchProducts(keyword.value, keyword.maxResults);

        for (const product of products) {
          let sellerDbId: string | undefined;
          if (product.externalSellerId) {
            sellerDbId = sellerDbIdByExternalId.get(product.externalSellerId);
            if (!sellerDbId) {
              const sellerStub = await upsertSeller(product.externalSellerId, null);
              sellerDbId = sellerStub.id;
              sellerDbIdByExternalId.set(product.externalSellerId, sellerDbId);
            }
          }

          const dbProduct = await upsertProduct(product, sellerDbId);

          const existing = trackedProducts.get(product.externalProductId);
          if (existing) {
            existing.keywordAppearances += 1;
            if (product.sponsored) existing.sponsoredCount += 1;
          } else {
            trackedProducts.set(product.externalProductId, {
              normalized: product,
              dbId: dbProduct.id,
              bestRank: Infinity,
              keywordAppearances: 1,
              sponsoredCount: product.sponsored ? 1 : 0,
              sellerCount: 0,
            });
          }
        }

        for (const obs of observations) {
          const tracked = trackedProducts.get(obs.externalProductId);
          if (!tracked) continue;
          tracked.bestRank = Math.min(tracked.bestRank, obs.rank);

          const product = products.find((p) => p.externalProductId === obs.externalProductId);
          await prisma.searchObservation.create({
            data: {
              analysisRunId: run.id,
              keywordId: keyword.id,
              productId: tracked.dbId,
              rank: obs.rank,
              page: obs.page,
              position: obs.position,
              sponsored: product?.sponsored ?? null,
              price: product?.currentPrice ?? null,
              rating: product?.rating ?? null,
              reviewCount: product?.reviewCount ?? null,
            },
          });
          observationCount++;
        }

        await prisma.keyword.update({ where: { id: keyword.id }, data: { lastAnalyzedAt: new Date() } });
        successfulKeywords++;
        await logger.info(`  "${keyword.value}": ${products.length} results, ${new Set(products.map((p) => p.externalProductId)).size} unique so far.`);
      } catch (err) {
        failedKeywords++;
        const reason = err instanceof Error ? err.message : String(err);
        await logger.error(`Keyword "${keyword.value}" failed: ${reason}`);
        await prisma.collectionError.create({
          data: { analysisRunId: run.id, keywordValue: keyword.value, reason },
        });
      }
    }

    // Resolve seller name/rating once per unique seller (not per product).
    const uniqueExternalSellerIds = [...sellerDbIdByExternalId.keys()];
    await logger.info(`Resolving ${uniqueExternalSellerIds.length} unique sellers...`);
    for (const externalSellerId of uniqueExternalSellerIds) {
      const anyProductForSeller = [...trackedProducts.values()].find(
        (t) => t.normalized.externalSellerId === externalSellerId,
      );
      if (!anyProductForSeller) continue;

      try {
        const resolved = await provider.getSellerDetails(anyProductForSeller.normalized);
        const sellerDbId = sellerDbIdByExternalId.get(externalSellerId)!;
        await upsertSeller(externalSellerId, resolved);

        const productsForSeller = [...trackedProducts.values()].filter(
          (t) => t.normalized.externalSellerId === externalSellerId,
        ).length;
        await recordSellerSnapshot(sellerDbId, run.id, resolved?.score ?? null, productsForSeller);
      } catch (err) {
        await logger.warn(`Seller ${externalSellerId} resolution failed: ${(err as Error).message}`);
      }
    }

    // Snapshot every unique product seen this run.
    await logger.info(`Recording snapshots for ${trackedProducts.size} unique products...`);
    for (const tracked of trackedProducts.values()) {
      await recordProductSnapshot({
        productDbId: tracked.dbId,
        analysisRunId: run.id,
        product: tracked.normalized,
        bestRank: tracked.bestRank === Infinity ? tracked.keywordAppearances : tracked.bestRank,
        keywordAppearances: tracked.keywordAppearances,
        sponsoredCount: tracked.sponsoredCount,
      });
    }

    const status = failedKeywords === 0 ? "completed" : "completed_with_warnings";
    const dateStr = new Date().toISOString().slice(0, 10);
    const excelPath = path.join(config.outputDirectory, `trendyol-market-analysis-${dateStr}.xlsx`);
    await mkdir(config.outputDirectory, { recursive: true });

    await prisma.analysisRun.update({
      where: { id: run.id },
      data: {
        status,
        completedAt: new Date(),
        successfulKeywords,
        failedKeywords,
        resultCount: observationCount,
        uniqueProductCount: trackedProducts.size,
        uniqueSellerCount: uniqueExternalSellerIds.length,
        excelPath,
        currentKeyword: null,
      },
    });

    await logger.info(`Generating Excel workbook at ${excelPath}...`);
    await generateExcel(run.id, excelPath);
    await logger.info(
      `Analysis complete: ${successfulKeywords}/${keywords.length} keywords, ${trackedProducts.size} unique products, ${uniqueExternalSellerIds.length} unique sellers.`,
    );

    return { runId: run.id, excelPath };
  } catch (err) {
    await logger.error(`Analysis failed: ${(err as Error).message}`);
    await prisma.analysisRun.update({
      where: { id: run.id },
      data: { status: "failed", completedAt: new Date() },
    });
    throw err;
  } finally {
    await provider.close();
  }
}
