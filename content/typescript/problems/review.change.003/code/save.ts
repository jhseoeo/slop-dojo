export function createSave(put: (text: string) => Promise<void>) {
  let last = Promise.resolve();
  return (text: string): Promise<void> => {
    last = last.then(() => put(text));
    return last;
  };
}
