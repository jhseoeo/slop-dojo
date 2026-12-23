import { expect, test } from "vitest";
import { convertAll } from "./main";

test("temp files stay until every conversion is over", async () => {
  let running = 0;
  let runningAtRemove = -1;
  const studio = {
    convert: async (name: string) => {
      running += 1;
      await new Promise((done) => setTimeout(done, name === "b" ? 1 : 10));
      running -= 1;
      if (name === "b") {
        throw new Error("bad file");
      }
    },
    removeTemp: () => {
      runningAtRemove = running;
      return Promise.resolve();
    },
  };
  await expect(convertAll(["a", "b"], studio)).rejects.toThrow("bad file");
  expect(runningAtRemove).toBe(0);
});
