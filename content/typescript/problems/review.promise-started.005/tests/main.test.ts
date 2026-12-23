import { expect, test } from "vitest";
import { boardText } from "./main";

test("shows both numbers", async () => {
  const text = await boardText(
    () => Promise.resolve(12),
    () => Promise.resolve(40),
  );
  expect(text).toBe("wait 12 min, snow 40 cm");
});
