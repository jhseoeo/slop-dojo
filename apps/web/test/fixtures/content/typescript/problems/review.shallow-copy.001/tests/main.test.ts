import { expect, test } from "vitest";
import { defaults, settingsFor } from "./main";

test("a quiet user gets no push alerts", () => {
  expect(settingsFor("ko", true)).toEqual({
    language: "ko",
    alerts: { email: true, push: false },
  });
  expect(defaults.language).toBe("en");
});
