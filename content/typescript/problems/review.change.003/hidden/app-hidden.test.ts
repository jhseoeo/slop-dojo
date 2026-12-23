import { expect, test } from "vitest";
import { openApp } from "./main";

const done = () => Promise.resolve();

test("a handover note keeps the temperature of that moment", async () => {
  const eel = { name: "eel", memo: "ok" };
  const app = openApp([eel], done);
  await app.writeTemp(eel, 24);
  app.leave("Mina");
  await app.writeTemp(eel, 27);
  await app.writeMemo(eel, "too warm");
  app.leave("Joon");
  expect(app.notes()).toEqual([
    ["Mina", "eel: 24 °C, ok"],
    ["Joon", "eel: 27 °C, too warm"],
  ]);
});

test("a star stays on its own tank after new temperatures", async () => {
  const one = { name: "jellyfish", memo: "small" };
  const two = { name: "jellyfish", memo: "big" };
  const app = openApp([one, two], done);
  app.tapStar(two);
  await app.writeTemp(two, 19);
  await app.writeTemp(one, 18);
  expect(app.screen()).toEqual([
    "* jellyfish: 19 °C, big",
    "jellyfish: 18 °C, small",
  ]);
});

test("the last temperature is the one that stays saved", async () => {
  const eel = { name: "eel", memo: "ok" };
  let saved = "";
  let wait = 30;
  const app = openApp([eel], async (text) => {
    const ms = wait;
    wait = 0;
    await new Promise((resolve) => setTimeout(resolve, ms));
    saved = text;
  });
  await Promise.all([app.writeTemp(eel, 24), app.writeTemp(eel, 27)]);
  expect(JSON.parse(saved)).toEqual([{ name: "eel", memo: "ok", temp: 27 }]);
});
