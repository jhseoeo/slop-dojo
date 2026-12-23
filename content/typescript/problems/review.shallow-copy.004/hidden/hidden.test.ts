import { expect, test } from "vitest";
import { addBox, undo } from "./main";

test("undo takes off the last box", () => {
  const editor = { slide: { title: "plan", boxes: [] }, history: [] };
  addBox(editor, "goal");
  addBox(editor, "budget");
  undo(editor);
  expect(editor.slide.boxes).toEqual(["goal"]);
});
