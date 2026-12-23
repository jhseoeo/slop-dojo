export interface Studio {
  convert(name: string): Promise<void>;
  removeTemp(): Promise<void>;
}

export async function convertAll(
  names: string[],
  studio: Studio,
): Promise<void> {
  const results = await Promise.allSettled(
    names.map((name) => studio.convert(name)),
  );
  await studio.removeTemp();
  for (const result of results) {
    if (result.status === "rejected") {
      throw result.reason;
    }
  }
}
