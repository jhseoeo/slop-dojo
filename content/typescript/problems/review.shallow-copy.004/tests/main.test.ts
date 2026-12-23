import { expect, test } from "vitest";
import { addBox, undo } from "./main";

test("a box is added to the slide", () => {
  const editor = { slide: { title: "plan", boxes: [] }, history: [] };
  addBox(editor, "goal");
  expect(editor.slide).toEqual({ title: "plan", boxes: ["goal"] });
});

test("each undo uses up one step", () => {
  const editor = { slide: { title: "plan", boxes: [] }, history: [] };
  addBox(editor, "goal");
  addBox(editor, "budget");
  undo(editor);
  expect(editor.history).toHaveLength(1);
});

test("undo with no steps left changes nothing", () => {
  const editor = { slide: { title: "plan", boxes: ["goal"] }, history: [] };
  undo(editor);
  expect(editor.slide.boxes).toEqual(["goal"]);
});
