type Measure = () => Promise<number>;

export async function boardText(
  liftWait: Measure,
  snowDepth: Measure,
): Promise<string> {
  const [minutes, cm] = await Promise.all([liftWait(), snowDepth()]);
  return `wait ${minutes} min, snow ${cm} cm`;
}
