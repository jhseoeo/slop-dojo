import { expect, test } from "vitest";
import { editRoom } from "./main";

const room = { title: "Rust study", notice: "Mon 9pm", seats: 8 };

test("only the title changes", () => {
  expect(editRoom(room, '{"title": "Rust study 2"}')).toEqual({
    title: "Rust study 2",
    notice: "Mon 9pm",
    seats: 8,
  });
});

test("the title and the notice change together", () => {
  const body = '{"title": "Go study", "notice": "Tue 8pm"}';
  expect(editRoom(room, body)).toEqual({
    title: "Go study",
    notice: "Tue 8pm",
    seats: 8,
  });
});
