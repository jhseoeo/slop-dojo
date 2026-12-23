import { expect, test } from "vitest";
import { donate } from "./main";

test("the donation is sent", async () => {
  const sent: number[] = [];
  await donate({ won: 10000 }, (won) => {
    sent.push(won);
    return Promise.resolve();
  });
  expect(sent).toEqual([10000]);
});

test("after a failure the button works again", async () => {
  const form = { won: 10000 };
  let tries = 0;
  const send = () => {
    tries += 1;
    return tries === 1
      ? Promise.reject(new Error("offline"))
      : Promise.resolve();
  };
  await expect(donate(form, send)).rejects.toThrow("offline");
  await donate(form, send);
  expect(tries).toBe(2);
});
