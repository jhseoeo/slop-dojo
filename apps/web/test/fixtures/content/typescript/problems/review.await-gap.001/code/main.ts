type FetchRate = (currency: string) => Promise<number>;

export class RateCache {
  private readonly rates = new Map<string, number>();
  private readonly fetchRate: FetchRate;

  constructor(fetchRate: FetchRate) {
    this.fetchRate = fetchRate;
  }

  async get(currency: string): Promise<number> {
    const known = this.rates.get(currency);
    if (known !== undefined) {
      return known;
    }
    const rate = await this.fetchRate(currency);
    this.rates.set(currency, rate);
    return rate;
  }
}
