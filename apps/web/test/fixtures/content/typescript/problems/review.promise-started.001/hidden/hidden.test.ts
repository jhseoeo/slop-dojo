import { expect, test } from "vitest";
import { sendInOrder } from "./main";

test("the next one starts after the last one is done", async () => {
  let running = 0;
  let most = 0;
  const send = async (phone: string) => {
    running += 1;
    most = Math.max(most, running);
    await new Promise((done) => setTimeout(done, 5));
    running -= 1;
    return phone;
  };
  await sendInOrder(["010-1", "010-2", "010-3"], send);
  expect(most).toBe(1);
});
