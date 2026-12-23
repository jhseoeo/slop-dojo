export type Order = { id: number; tags: string[]; note?: string | undefined };

export async function fails(message: string): Promise<never> {
  await new Promise((resolve) => setTimeout(resolve, 1));
  throw new RangeError(message);
}
