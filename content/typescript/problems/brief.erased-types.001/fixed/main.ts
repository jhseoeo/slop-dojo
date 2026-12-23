interface Weighing {
  trackingNo: string;
  grams: unknown;
}

export function parcelFee(body: string): number {
  const { trackingNo, grams } = JSON.parse(body) as Weighing;
  if (typeof grams !== "number") {
    throw new Error(`no weight for ${trackingNo}`);
  }
  if (grams <= 1000) {
    return 4000;
  }
  return 4000 + Math.ceil((grams - 1000) / 500) * 700;
}
