import { expect, test } from "vitest";
import { join } from "./main";

test("two parents agree while one jacket is left", async () => {
  const trip = { jackets: 2, kids: ["mina"] };
  const yes = () => Promise.resolve(true);
  const answers = await Promise.all([
    join(trip, "joon", yes),
    join(trip, "sora", yes),
  ]);
  expect(trip.kids).toHaveLength(2);
  expect(answers.sort()).toEqual(["full", "joined"]);
});
