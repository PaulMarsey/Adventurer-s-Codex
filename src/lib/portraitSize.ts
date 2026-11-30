/** Portraits are shrunk to this many pixels on the longest side. */
export const PORTRAIT_SIZE = 512;

export function fitWithin(width: number, height: number, max = PORTRAIT_SIZE) {
  if (!width || !height) return { width: max };
  return width >= height ? { width: Math.min(max, width) } : { height: Math.min(max, height) };
}
