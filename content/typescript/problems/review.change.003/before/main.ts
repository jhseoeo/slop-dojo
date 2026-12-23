import { handOver, type Handover } from "./handover";
import { createSave } from "./save";
import { screenLines, tankLine } from "./screen";
import type { Tank } from "./tank";

export function openApp(tanks: Tank[], put: (text: string) => Promise<void>) {
  const save = createSave(put);
  const handovers: Handover[] = [];
  return {
    writeMemo: (tank: Tank, memo: string) => {
      tank.memo = memo;
      return save(JSON.stringify(tanks));
    },
    leave: (keeper: string) => {
      handOver(handovers, keeper, tanks);
    },
    screen: () => screenLines(tanks),
    notes: () =>
      handovers.map((note) => [
        note.keeper,
        ...note.tanks.map((tank) => tankLine(tank)),
      ]),
  };
}
