type Send = (file: string) => Promise<void>;

export async function emptyRecorder(
  files: string[],
  upload: Send,
  erase: Send,
): Promise<void> {
  for (const file of files) {
    const [sent] = await Promise.allSettled([upload(file)]);
    await erase(file);
    if (sent.status === "rejected") {
      throw new Error(`could not upload ${file}`);
    }
  }
}
