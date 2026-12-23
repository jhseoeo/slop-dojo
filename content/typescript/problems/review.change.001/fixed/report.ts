import type { CallRecord } from "./record";

export function reportLines(record: CallRecord): string[] {
  return record.trucks.map(
    (truck) => `${truck.name}: ${truck.place}, ${String(truck.water)} L`,
  );
}
