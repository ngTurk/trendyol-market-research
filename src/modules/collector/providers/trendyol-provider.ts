/**
 * A plain HTTP client gets hard-blocked by Cloudflare on trendyol.com
 * regardless of headers (verified: HTTP 403 "Attention Required" on both
 * /sr and product pages). A real, headless Chromium (Playwright) passes
 * because it genuinely is a browser — this is not fingerprint spoofing or
 * challenge-solving, just running actual browser software. We reuse a
 * single BrowserContext across requests so the Cloudflare clearance cookie
 * (__cf_bm) persists across a run, the same as one continuous human
 * browsing session would.
 *
 * Data is still read from the same structured JSON Trendyol embeds in its
 * SSR HTML for hydration (window['__single-search-result__PROPS'] on search
 * pages, window['__ss-header__PROPS'] on storefront pages) rather than
 * scraped via CSS selectors — Playwright only solves the network-level
 * block; the parsing strategy is unchanged and far more stable than DOM
 * scraping.
 */
import { chromium, type Browser, type BrowserContext } from "playwright";
import { config } from "../../../lib/config/index";
import {
  normalizeProduct,
  type RawProduct,
} from "../normalizers/normalize-product";
import { cacheRawResponse } from "../raw-cache";
import { delay, withRetry } from "../rate-limiter/index";
import type {
  MarketplaceProvider,
  NormalizedSeller,
  SearchObservationRow,
  SearchResult,
} from "./marketplace-provider";
import type { NormalizedProduct } from "../normalizers/normalize-product";

const SEARCH_PROPS_KEY = "__single-search-result__PROPS";
const STOREFRONT_HEADER_PROPS_KEY = "__ss-header__PROPS";

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36";

export interface TrendyolProviderConfig {
  requestDelayMs?: number;
  retryCount?: number;
  headless?: boolean;
}

export class TrendyolProvider implements MarketplaceProvider {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private readonly requestDelayMs: number;
  private readonly retryCount: number;
  private readonly headless: boolean;

  constructor(providerConfig: TrendyolProviderConfig = {}) {
    this.requestDelayMs = providerConfig.requestDelayMs ?? config.requestDelayMs;
    this.retryCount = providerConfig.retryCount ?? config.retryCount;
    this.headless = providerConfig.headless ?? true;
  }

  private async ensureContext(): Promise<BrowserContext> {
    if (this.context) return this.context;
    this.browser = await chromium.launch({ headless: this.headless });
    this.context = await this.browser.newContext({
      locale: "tr-TR",
      userAgent: USER_AGENT,
    });
    return this.context;
  }

  async searchProducts(keyword: string, maxResults: number): Promise<SearchResult> {
    const context = await this.ensureContext();
    const products: NormalizedProduct[] = [];
    const observations: SearchObservationRow[] = [];
    let page = 1;
    let rank = 0;

    while (products.length < maxResults) {
      const url = `https://www.trendyol.com/sr?q=${encodeURIComponent(keyword)}&pi=${page}`;

      const data = await withRetry(
        () => this.fetchSearchPage(context, url, page, keyword),
        {
          retries: this.retryCount,
          onRetry: (attempt, err) =>
            console.warn(`  retry ${attempt}/${this.retryCount} for "${keyword}" page ${page}: ${(err as Error).message}`),
        },
      );

      const rawProducts = data.products ?? [];
      if (rawProducts.length === 0) break;

      await cacheRawResponse(url, data);

      for (let i = 0; i < rawProducts.length && products.length < maxResults; i++) {
        const normalized = normalizeProduct(rawProducts[i]);
        products.push(normalized);
        rank++;
        observations.push({
          externalProductId: normalized.externalProductId,
          rank,
          page,
          position: i + 1,
        });
      }

      page++;
      await delay(this.requestDelayMs);
    }

    return { products, observations };
  }

  private async fetchSearchPage(
    context: BrowserContext,
    url: string,
    page: number,
    keyword: string,
  ): Promise<{ products?: RawProduct[]; total?: number }> {
    const tab = await context.newPage();
    try {
      const response = await tab.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      const status = response?.status() ?? 0;
      if (status !== 200) {
        throw new Error(`Non-200 response (${status}) on page ${page} for keyword "${keyword}"`);
      }
      const props = await tab.evaluate((key) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (window as any)[key] ?? null;
      }, SEARCH_PROPS_KEY);

      const data = props?.data ?? null;
      if (!data?.products) {
        throw new Error(`Could not extract product data from page ${page} for keyword "${keyword}"`);
      }
      return data;
    } finally {
      await tab.close();
    }
  }

  async getSellerDetails(product: NormalizedProduct): Promise<NormalizedSeller | null> {
    if (!product.externalSellerId) return null;
    const context = await this.ensureContext();

    let storefrontUrl: string | null;
    try {
      storefrontUrl = await withRetry(() => this.resolveStorefrontUrl(context, product), {
        retries: this.retryCount,
      });
    } catch (err) {
      console.warn(`  seller ${product.externalSellerId} storefront lookup failed: ${(err as Error).message}`);
      return null;
    }

    if (!storefrontUrl) return null;
    await delay(this.requestDelayMs);

    try {
      const seller = await withRetry(
        () => this.fetchSellerFromStorefront(context, storefrontUrl!, product.externalSellerId!),
        { retries: this.retryCount },
      );
      return seller;
    } catch (err) {
      console.warn(`  seller ${product.externalSellerId} storefront parse failed: ${(err as Error).message}`);
      return null;
    } finally {
      await delay(this.requestDelayMs);
    }
  }

  private async resolveStorefrontUrl(
    context: BrowserContext,
    product: NormalizedProduct,
  ): Promise<string | null> {
    const productTab = await context.newPage();
    try {
      // The storefront link is injected client-side after hydration, so we
      // need to wait for network activity to settle, not just DOMContentLoaded.
      await productTab.goto(product.url, { waitUntil: "networkidle", timeout: 30000 });
      return await productTab.evaluate(() => {
        const anchors = Array.from(document.querySelectorAll("a[href*='/magaza/']"));
        const href = anchors[0]?.getAttribute("href") ?? null;
        if (!href) return null;
        return href.startsWith("http") ? href : `https://www.trendyol.com${href}`;
      });
    } finally {
      await productTab.close();
    }
  }

  private async fetchSellerFromStorefront(
    context: BrowserContext,
    storefrontUrl: string,
    fallbackExternalSellerId: string,
  ): Promise<NormalizedSeller | null> {
    const storeTab = await context.newPage();
    try {
      await storeTab.goto(storefrontUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
      const seller = await storeTab.evaluate((key) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const props = (window as any)[key];
        return props?.data?.store?.meta?.seller ?? null;
      }, STOREFRONT_HEADER_PROPS_KEY);

      if (!seller) return null;
      await cacheRawResponse(storefrontUrl, seller);

      return {
        externalSellerId: String(seller.id ?? fallbackExternalSellerId),
        name: seller.name ?? null,
        officialName: seller.officialName ?? null,
        score: seller.score ?? null,
        url: storefrontUrl,
      };
    } finally {
      await storeTab.close();
    }
  }

  async close(): Promise<void> {
    await this.context?.close();
    await this.browser?.close();
    this.context = null;
    this.browser = null;
  }
}
