import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "../../lib/config/index";

/**
 * Persists raw provider payloads keyed by URL+timestamp so that if
 * normalization/analysis logic changes later, we can recompute without
 * re-collecting from Trendyol (section 22: Raw Data sheet / recompute
 * requirement).
 */
export async function cacheRawResponse(url: string, payload: unknown): Promise<string> {
  const dir = config.rawCacheDirectory;
  await mkdir(dir, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const hash = createHash("sha256").update(url).digest("hex").slice(0, 12);
  const filePath = path.join(dir, `${timestamp}_${hash}.json`);

  await writeFile(filePath, JSON.stringify({ url, collectedAt: new Date().toISOString(), payload }));
  return filePath;
}
