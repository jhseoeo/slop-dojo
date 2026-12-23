import { expect, test } from "vitest";
import { playGuide } from "./main";

test("the speaker reads one text at a time", async () => {
  let reading = 0;
  let most = 0;
  const speak = async () => {
    reading += 1;
    most = Math.max(most, reading);
    await Promise.resolve();
    reading -= 1;
  };
  await playGuide({ title: "Moon", lines: ["a", "b", "c"] }, speak);
  expect(most).toBe(1);
});
