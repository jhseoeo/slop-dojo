import { expect, test } from "vitest";
import { join } from "./main";

const yes = () => Promise.resolve(true);
const no = () => Promise.resolve(false);

test("a child joins when the parent agrees", async () => {
  const trip = { jackets: 2, kids: ["mina"] };
  expect(await join(trip, "joon", yes)).toBe("joined");
  expect(trip.kids).toEqual(["mina", "joon"]);
});

test("a child stays out when the parent says no", async () => {
  const trip = { jackets: 2, kids: ["mina"] };
  expect(await join(trip, "joon", no)).toBe("not allowed");
  expect(trip.kids).toEqual(["mina"]);
});

test("no more children than life jackets", async () => {
  const trip = { jackets: 1, kids: ["mina"] };
  expect(await join(trip, "joon", yes)).toBe("full");
  expect(trip.kids).toEqual(["mina"]);
});
