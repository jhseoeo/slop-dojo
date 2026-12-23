type Send = (file: string) => Promise<void>;

export async function emptyRecorder(
  files: string[],
  upload: Send,
  erase: Send,
): Promise<void> {
  for (const file of files) {
    await upload(file);
    await erase(file);
  }
}
