import { test } from "vitest";
import { addBox, undo } from "./main";

test("example", () => {
  const editor = { slide: { title: "plan", boxes: [] }, history: [] };
  const show = () => {
    console.log(`> ${editor.slide.boxes.join(", ") || "no boxes"}`);
  };
  addBox(editor, "goal");
  addBox(editor, "budget");
  show();
  undo(editor);
  show();
});
