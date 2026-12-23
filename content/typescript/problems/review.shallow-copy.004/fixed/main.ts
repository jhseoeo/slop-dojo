interface Slide {
  title: string;
  boxes: string[];
}

interface Editor {
  slide: Slide;
  history: Slide[];
}

export function addBox(editor: Editor, text: string): void {
  editor.history.push({
    ...editor.slide,
    boxes: [...editor.slide.boxes],
  });
  editor.slide.boxes.push(text);
}

export function undo(editor: Editor): void {
  const before = editor.history.pop();
  if (before !== undefined) {
    editor.slide = before;
  }
}
