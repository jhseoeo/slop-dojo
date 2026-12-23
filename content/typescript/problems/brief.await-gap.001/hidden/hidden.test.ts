import { expect, test } from "vitest";
import { donate } from "./main";

test("two taps before the answer send one donation", async () => {
  const form = { won: 10000 };
  let sent = 0;
  const send = () => {
    sent += 1;
    return Promise.resolve();
  };
  await Promise.all([donate(form, send), donate(form, send)]);
  expect(sent).toBe(1);
});
