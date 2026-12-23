import { expect, test } from "vitest";
import { editRoom } from "./main";

test("the host cannot change the number of seats", () => {
  const room = { title: "Rust study", notice: "Mon 9pm", seats: 8 };
  const edited = editRoom(room, '{"title": "Big study", "seats": 500}');
  expect(edited.title).toBe("Big study");
  expect(edited.seats).toBe(8);
  expect(editRoom(room, '{"seats": 2}').seats).toBe(8);
});
