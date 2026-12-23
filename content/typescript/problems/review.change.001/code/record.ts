import type { Board, Truck } from "./trucks";

export interface CallRecord {
  address: string;
  trucks: Truck[];
}

export function recordCall(
  records: CallRecord[],
  board: Board,
  address: string,
): void {
  records.push({ address, trucks: [...board.trucks] });
}
