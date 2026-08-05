import type { NormalizedProduct } from "../normalizers/normalize-product";

export interface SearchObservationRow {
  externalProductId: string;
  rank: number;
  page: number;
  position: number;
}

export interface SearchResult {
  products: NormalizedProduct[];
  observations: SearchObservationRow[];
}

export interface NormalizedSeller {
  externalSellerId: string;
  name: string | null;
  officialName: string | null;
  score: number | null;
  url: string | null;
}

/**
 * Marketplace-agnostic collection interface. Analytics/export code should
 * only ever depend on this and the normalized models, never on
 * marketplace-specific raw shapes, so future providers (Etsy, Amazon,
 * Hepsiburada) can be added without touching analytics/export.
 */
export interface MarketplaceProvider {
  searchProducts(keyword: string, maxResults: number): Promise<SearchResult>;
  getSellerDetails(product: NormalizedProduct): Promise<NormalizedSeller | null>;
  close(): Promise<void>;
}
