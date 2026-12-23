import { moveTruck, setWater, type Board, type Truck } from "./trucks";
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
    water: (name: string, liters: number) => {
      setWater(board, name, liters);
    },
    screen: () => screenLines(board),
    reports: () => records.map((record) => reportLines(record)),
  };
}
