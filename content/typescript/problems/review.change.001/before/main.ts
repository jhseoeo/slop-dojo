import { moveTruck, type Board, type Truck } from "./trucks";
import { recordCall, type CallRecord } from "./record";
import { reportLines } from "./report";
import { screenLines } from "./screen";

export function openDesk(trucks: Truck[]) {
  const board: Board = { trucks };
  const records: CallRecord[] = [];
  return {
    call: (address: string) => {
      recordCall(records, board, address);
    },
    move: (name: string, place: string) => {
      moveTruck(board, name, place);
    },
    screen: () => screenLines(board),
    reports: () => records.map((record) => reportLines(record)),
  };
}
