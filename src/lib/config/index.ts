import "dotenv/config";

function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const config = {
  databaseUrl: process.env.DATABASE_URL ?? "file:./dev.db",
  // Lower than the brief's 100 default: full browser-navigation-based
  // collection makes 100/keyword a 30-90+ minute run (see plan POC
  // addendum). Configurable per-keyword and per-run regardless.
  resultsPerKeyword: envInt("RESULTS_PER_KEYWORD", 40),
  requestDelayMs: envInt("REQUEST_DELAY", 1200),
  maxConcurrency: envInt("MAX_CONCURRENCY", 1),
  retryCount: envInt("RETRY_COUNT", 3),
  outputDirectory: process.env.OUTPUT_DIRECTORY ?? "exports",
  rawCacheDirectory: process.env.RAW_CACHE_DIRECTORY ?? "data/raw",
  aiProvider: process.env.AI_PROVIDER ?? null,
  aiApiKey: process.env.AI_API_KEY ?? null,
  aiModel: process.env.AI_MODEL ?? null,
} as const;
