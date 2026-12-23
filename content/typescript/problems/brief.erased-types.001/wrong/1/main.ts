interface Weighing {
  trackingNo: string;
  grams: number;
}

export function parcelFee(body: string): number {
  const { grams } = JSON.parse(body) as Weighing;
  if (grams <= 1000) {
    return 4000;
  }
  return 4000 + Math.ceil((grams - 1000) / 500) * 700;
}
