import { expect, test } from "vitest";
import { sendInOrder } from "./main";

test("returns the receipts in the order of the numbers", async () => {
  const send = (phone: string) => Promise.resolve(`sent ${phone}`);
  expect(await sendInOrder(["010-1", "010-2"], send)).toEqual([
    "sent 010-1",
    "sent 010-2",
  ]);
});
