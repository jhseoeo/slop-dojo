import { expect, test } from "vitest";
import { settingsFor } from "./main";

test("a quiet user does not change the next user", () => {
  settingsFor("ko", true);
  expect(settingsFor("en", false).alerts.push).toBe(true);
});
