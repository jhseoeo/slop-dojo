import { expect, test } from "vitest";
import { takeNumber } from "./main";

test("numbers go up by one", async () => {
  const desk = { last: 11 };
  const printed: number[] = [];
  const print = (next: number) => {
    printed.push(next);
    return Promise.resolve(`No. ${next}`);
  };
  expect(await takeNumber(desk, print)).toBe("No. 12");
  expect(await takeNumber(desk, print)).toBe("No. 13");
  expect(printed).toEqual([12, 13]);
});

test("a paper jam is an error", async () => {
  const print = () => Promise.reject(new Error("paper jam"));
  await expect(takeNumber({ last: 11 }, print)).rejects.toThrow("paper jam");
});
