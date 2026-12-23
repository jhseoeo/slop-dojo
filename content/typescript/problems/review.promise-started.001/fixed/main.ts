interface Guide {
  title: string;
  lines: string[];
}

type Speak = (text: string) => Promise<void>;

export async function playGuide(guide: Guide, speak: Speak): Promise<void> {
  await speak(guide.title);
  for (const line of guide.lines) {
    await speak(line);
  }
}
