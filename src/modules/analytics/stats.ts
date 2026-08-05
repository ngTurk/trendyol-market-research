export function average(nums: number[]): number | null {
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

export function median(nums: number[]): number | null {
  if (!nums.length) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function min(nums: number[]): number | null {
  return nums.length ? Math.min(...nums) : null;
}

export function max(nums: number[]): number | null {
  return nums.length ? Math.max(...nums) : null;
}

export function round(value: number | null, decimals = 2): number | null {
  if (value == null) return null;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function percent(numerator: number, denominator: number): number | null {
  if (denominator === 0) return null;
  return round((numerator / denominator) * 100, 1);
}

export function compact<T>(values: Array<T | null | undefined>): T[] {
  return values.filter((v): v is T => v != null);
}
