import { expect, test } from "vitest";
import { emptyRecorder } from "./main";

test("a file that was not uploaded stays on the recorder", async () => {
  const recorder = new Set(["mon.wav"]);
  const upload = () => Promise.reject(new Error("offline"));
  const erase = (file: string) => {
    recorder.delete(file);
    return Promise.resolve();
  };
  await expect(emptyRecorder(["mon.wav"], upload, erase)).rejects.toThrow();
  expect(recorder.has("mon.wav")).toBe(true);
});
