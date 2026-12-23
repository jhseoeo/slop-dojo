export interface Studio {
  convert(name: string): Promise<void>;
  removeTemp(): Promise<void>;
}

export async function convertAll(
  names: string[],
  studio: Studio,
): Promise<void> {
  try {
    await Promise.all(names.map((name) => studio.convert(name)));
  } finally {
    await studio.removeTemp();
  }
}
