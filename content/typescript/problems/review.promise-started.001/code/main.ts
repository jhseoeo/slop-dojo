interface Guide {
  title: string;
  lines: string[];
}

type Speak = (text: string) => Promise<void>;

export async function playGuide(guide: Guide, speak: Speak): Promise<void> {
  await speak(guide.title);
  await Promise.all(guide.lines.map((line) => speak(line)));
}
