import { expect, test } from "vitest";
import { boardText } from "./main";

test("the snow sensor answers first", async () => {
  let sendWait: (minutes: number) => void = () => undefined;
  const liftWait = () =>
    new Promise<number>((done) => {
      sendWait = done;
    });
  const snowDepth = () => {
    sendWait(12);
    return Promise.resolve(40);
  };
  expect(await boardText(liftWait, snowDepth)).toBe("wait 12 min, snow 40 cm");
});

test("a broken sensor is an error", async () => {
  const broken = () => Promise.reject(new Error("no snow data"));
  await expect(boardText(() => Promise.resolve(12), broken)).rejects.toThrow(
    "no snow data",
  );
});
