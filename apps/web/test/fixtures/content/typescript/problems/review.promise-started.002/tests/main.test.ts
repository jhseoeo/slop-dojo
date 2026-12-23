import { expect, test } from "vitest";
import { convertAll } from "./main";

test("temp files are removed after a failure too", async () => {
  let removed = 0;
  const studio = {
    convert: (name: string) =>
      name === "b" ? Promise.reject(new Error("bad file")) : Promise.resolve(),
    removeTemp: () => {
      removed += 1;
      return Promise.resolve();
    },
  };
  await expect(convertAll(["a", "b"], studio)).rejects.toThrow("bad file");
  expect(removed).toBe(1);
});
