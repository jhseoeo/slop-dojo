import { expect, test } from "vitest";
import { openApp } from "./main";

const done = () => Promise.resolve();

test("the screen shows the temperature", async () => {
  const eel = { name: "eel", memo: "ok" };
  const penguin = { name: "penguin", memo: "ok" };
  const app = openApp([eel, penguin], done);
  await app.writeTemp(penguin, 0);
  expect(app.screen()).toEqual(["eel: not measured, ok", "penguin: 0 °C, ok"]);
});

test("a starred tank comes first", () => {
  const eel = { name: "eel", memo: "ok" };
  const ray = { name: "ray", memo: "eats less" };
  const app = openApp([eel, ray], done);
  app.tapStar(ray);
  expect(app.screen()).toEqual([
    "* ray: not measured, eats less",
    "eel: not measured, ok",
  ]);
  app.tapStar(ray);
  expect(app.screen()[0]).toBe("eel: not measured, ok");
});

test("the handover note has the temperature", async () => {
  const eel = { name: "eel", memo: "ok" };
  const app = openApp([eel], done);
  await app.writeTemp(eel, 24);
  app.leave("Mina");
  expect(app.notes()).toEqual([["Mina", "eel: 24 °C, ok"]]);
});
