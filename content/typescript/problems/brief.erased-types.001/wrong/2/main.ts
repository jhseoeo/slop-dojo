interface Weighing {
  trackingNo: string;
  grams: unknown;
}

// Number(null) is 0, so a parcel nobody weighed still gets the lowest fee.
export function parcelFee(body: string): number {
  const weighing = JSON.parse(body) as Weighing;
  const grams = Number(weighing.grams);
  if (grams <= 1000) {
    return 4000;
  }
  return 4000 + Math.ceil((grams - 1000) / 500) * 700;
}
