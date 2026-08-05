import { config } from "../../lib/config/index";
import { prisma } from "../../lib/db/client";

export interface ClassificationResult {
  category: string | null;
  theme: string | null;
  subtheme: string | null;
  audience: string | null;
  occasion: string | null;
  personalized: boolean | null;
}

export function isAiClassificationEnabled(): boolean {
  return !!config.aiApiKey;
}

/**
 * Optional AI classification of raw product titles/metadata into normalized
 * themes (section 23). AI never decides what to sell — it only labels raw
 * data, and results are stored in a separate Classification table tagged
 * with classificationSource="ai" so they're never confused with scraped
 * facts. No-ops entirely when AI_API_KEY isn't configured; the app must work
 * fully without it.
 *
 * Caches by product (via the Classification table's unique productId) so
 * identical products are never re-classified/re-billed across runs.
 */
export async function classifyProductIfNeeded(productDbId: string, title: string): Promise<void> {
  if (!isAiClassificationEnabled()) return;

  const existing = await prisma.classification.findUnique({ where: { productId: productDbId } });
  if (existing) return;

  const result = await callClassifier(title);
  if (!result) return;

  await prisma.classification.create({
    data: {
      productId: productDbId,
      category: result.category,
      theme: result.theme,
      subtheme: result.subtheme,
      audience: result.audience,
      occasion: result.occasion,
      personalized: result.personalized,
      classificationSource: "ai",
      classificationModel: config.aiModel,
      classificationVersion: "v1",
    },
  });
}

/**
 * Placeholder for the actual provider call (Claude/OpenAI/etc via
 * AI_PROVIDER). Not wired to a live API in V1 — the Themes sheet works fine
 * with zero classifications (it just reports "no data"), and this keeps the
 * app fully functional without an AI key, per the brief's requirement.
 */
async function callClassifier(_title: string): Promise<ClassificationResult | null> {
  return null;
}
