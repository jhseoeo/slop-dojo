import { test } from "vitest";
import { join } from "./main";

test("example", async () => {
  const trip = { jackets: 2, kids: ["mina"] };
  const yes = () => Promise.resolve(true);
  await Promise.all([join(trip, "joon", yes), join(trip, "sora", yes)]);
  console.log(`> ${trip.kids.join(", ")}`);
});
