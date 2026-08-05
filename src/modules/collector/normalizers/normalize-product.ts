export interface RawPrice {
  old?: number | null;
  current?: number | null;
  originalPrice?: number | null;
  discountedPrice?: number | null;
  currency?: string | null;
}

export interface RawRating {
  averageRating?: number | null;
  totalCount?: number | null;
}

export interface RawProduct {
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

export interface NormalizedProduct {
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
  raw: RawProduct;
}

/**
 * Trendyol uses 0 as a sentinel for "no original/discounted price set", not
 * an actual price of zero. Treat it as absent so we never claim a product
 * costs 0.
 */
function priceOrNull(value: number | null | undefined): number | null {
  return value != null && value > 0 ? value : null;
}

export function normalizeProduct(raw: RawProduct): NormalizedProduct {
  const current = priceOrNull(raw.price?.current) ?? priceOrNull(raw.price?.discountedPrice);
  const original = priceOrNull(raw.price?.old) ?? priceOrNull(raw.price?.originalPrice);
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
    currentPrice: current ?? null,
    originalPrice: original,
    discountPercent,
    rating:
      raw.ratingScore?.averageRating != null
        ? Math.round(raw.ratingScore.averageRating * 100) / 100
        : null,
    reviewCount: raw.ratingScore?.totalCount ?? null,
    variantCount: raw.variantCount ?? null,
    advertType: raw.advertType ?? null,
    sponsored: raw.advertType == null ? null : raw.advertType.toUpperCase() !== "DEFAULT",
    mainImageUrl: raw.image ?? null,
    imageUrls: raw.images ?? [],
    freeCargo: raw.freeCargo ?? null,
    rushDelivery: raw.rushDelivery ?? null,
    sameDayShipping: raw.sameDayShipping ?? null,
    nextDayDelivery: raw.nextDayDelivery ?? null,
    raw,
  };
}
