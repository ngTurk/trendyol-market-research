/**
 * Phase 0 POC: prove we can reliably collect Trendyol search results.
 *
 * A plain Node `fetch` gets hard-blocked (HTTP 403, Cloudflare "Attention
 * Required") regardless of headers, because Cloudflare fingerprints the
 * TLS/HTTP client, not just the User-Agent. A real, headless Chromium
 * (Playwright) passes because it genuinely is a browser. We reuse a single
 * browser context across requests so the Cloudflare clearance cookie
 * (__cf_bm, ~30min TTL) persists, same as a normal browsing session would.
 *
 * We still extract the same inline `window['__single-search-result__PROPS']`
 * JSON blob rather than scraping the DOM with selectors — Playwright just
 * gets us past the network-level block; the parsing strategy is unchanged.
 *
 * Usage: npx tsx src/poc/search-trendyol.ts "duvar halısı" 10
 */

import { chromium, type Browser, type BrowserContext } from "playwright";

const PROPS_KEY = "__single-search-result__PROPS";

interface RawPrice {
  old?: number | null;
  current?: number | null;
  originalPrice?: number | null;
  discountedPrice?: number | null;
  currency?: string | null;
}

interface RawRating {
  averageRating?: number | null;
  totalCount?: number | null;
}

interface RawProduct {
  id: number;
  name: string;
  url: string;
  brand?: string | null;
  merchantId?: number | null;
  category?: { id?: number; name?: string } | null;
  price?: RawPrice | null;
  ratingScore?: RawRating | null;
  variantCount?: number | null;
  image?: string | null;
  images?: string[] | null;
  advertType?: string | null;
  freeCargo?: boolean | null;
  rushDelivery?: boolean | null;
  sameDayShipping?: boolean | null;
  nextDayDelivery?: boolean | null;
}

interface NormalizedProduct {
  externalProductId: string;
  name: string;
  url: string;
  brand: string | null;
  categoryId: string | null;
  categoryName: string | null;
  externalSellerId: string | null;
  currentPrice: number | null;
  originalPrice: number | null;
  discountPercent: number | null;
  rating: number | null;
  reviewCount: number | null;
  variantCount: number | null;
  advertType: string | null;
  sponsored: boolean | null;
  mainImageUrl: string | null;
  imageUrls: string[];
  freeCargo: boolean | null;
  rushDelivery: boolean | null;
  sameDayShipping: boolean | null;
  nextDayDelivery: boolean | null;
}

interface SearchObservationRow {
  keyword: string;
  externalProductId: string;
  rank: number;
  page: number;
  position: number;
}

function normalizeProduct(raw: RawProduct): NormalizedProduct {
  const current = raw.price?.current ?? raw.price?.discountedPrice ?? null;
  // Trendyol uses 0 as a sentinel for "no original/discounted price set",
  // not an actual price of zero — normalize that to null so we never claim
  // a product costs 0.
  const rawOriginal = raw.price?.old ?? raw.price?.originalPrice ?? null;
  const original = rawOriginal != null && rawOriginal > 0 ? rawOriginal : null;
  const discountPercent =
    current != null && original != null && original > 0
      ? Math.round(((original - current) / original) * 1000) / 10
      : null;

  return {
    externalProductId: String(raw.id),
    name: raw.name,
    url: raw.url.startsWith("http") ? raw.url : `https://www.trendyol.com${raw.url}`,
    brand: raw.brand ?? null,
    categoryId: raw.category?.id != null ? String(raw.category.id) : null,
    categoryName: raw.category?.name ?? null,
    externalSellerId: raw.merchantId != null ? String(raw.merchantId) : null,
    currentPrice: current,
    originalPrice: original,
    discountPercent,
    rating:
      raw.ratingScore?.averageRating != null
        ? Math.round(raw.ratingScore.averageRating * 100) / 100
        : null,
    reviewCount: raw.ratingScore?.totalCount ?? null,
    variantCount: raw.variantCount ?? null,
    advertType: raw.advertType ?? null,
    sponsored:
      raw.advertType == null ? null : raw.advertType.toUpperCase() !== "DEFAULT",
    mainImageUrl: raw.image ?? null,
    imageUrls: raw.images ?? [],
    freeCargo: raw.freeCargo ?? null,
    rushDelivery: raw.rushDelivery ?? null,
    sameDayShipping: raw.sameDayShipping ?? null,
    nextDayDelivery: raw.nextDayDelivery ?? null,
  };
}

async function fetchSearchPageData(
  context: BrowserContext,
  keyword: string,
  page: number,
): Promise<{ data: { products?: RawProduct[]; total?: number } | null }> {
  const url = `https://www.trendyol.com/sr?q=${encodeURIComponent(keyword)}&pi=${page}`;
  const tab = await context.newPage();
  try {
    const response = await tab.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    const status = response?.status() ?? 0;
    console.log(`  [page ${page}] HTTP ${status}`);
    if (status !== 200) {
      throw new Error(`Non-200 response (${status}) on page ${page} for "${keyword}"`);
    }

    const props = await tab.evaluate((key) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (window as any)[key] ?? null;
    }, PROPS_KEY);

    return { data: props?.data ?? null };
  } finally {
    await tab.close();
  }
}

async function searchProducts(
  context: BrowserContext,
  keyword: string,
  maxResults: number,
): Promise<{ products: NormalizedProduct[]; observations: SearchObservationRow[] }> {
  const products: NormalizedProduct[] = [];
  const observations: SearchObservationRow[] = [];
  let page = 1;
  let rank = 0;

  while (products.length < maxResults) {
    const { data } = await fetchSearchPageData(context, keyword, page);

    if (!data?.products) {
      throw new Error(`Could not extract product data from page ${page} for "${keyword}"`);
    }

    const rawProducts = data.products;
    if (rawProducts.length === 0) break;

    for (let i = 0; i < rawProducts.length && products.length < maxResults; i++) {
      const normalized = normalizeProduct(rawProducts[i]);
      products.push(normalized);
      rank++;
      observations.push({
        keyword,
        externalProductId: normalized.externalProductId,
        rank,
        page,
        position: i + 1,
      });
    }

    page++;
    await new Promise((r) => setTimeout(r, 1200)); // conservative delay between page loads
  }

  return { products, observations };
}

async function main() {
  const keyword = process.argv[2] ?? "duvar halısı";
  const maxResults = Number(process.argv[3] ?? 10);

  console.log(`Searching "${keyword}" for up to ${maxResults} products (Playwright/Chromium)...`);

  let browser: Browser | null = null;
  try {
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      locale: "tr-TR",
      userAgent:
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
    });

    const { products, observations } = await searchProducts(context, keyword, maxResults);

    console.log(`\nCollected ${products.length} products, ${observations.length} observations.\n`);
    console.log(JSON.stringify(products, null, 2));

    const advertTypes = new Set(products.map((p) => p.advertType));
    console.log(`\nDistinct advertType values seen: ${[...advertTypes].join(", ")}`);

    const fs = await import("node:fs/promises");
    await fs.mkdir("data/poc", { recursive: true });
    await fs.writeFile(
      "data/poc/last-search.json",
      JSON.stringify({ keyword, maxResults, products, observations }, null, 2),
    );
    console.log(`\nSaved to data/poc/last-search.json`);
  } finally {
    await browser?.close();
  }
}

main().catch((err) => {
  console.error("POC FAILED:", err);
  process.exit(1);
});
