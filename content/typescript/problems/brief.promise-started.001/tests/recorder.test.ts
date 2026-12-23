import { expect, test } from "vitest";
import { emptyRecorder } from "./main";

test("every file moves to the server", async () => {
  const server: string[] = [];
  const recorder = new Set(["mon.wav", "tue.wav"]);
  await emptyRecorder(
    ["mon.wav", "tue.wav"],
    (file) => {
      server.push(file);
      return Promise.resolve();
    },
    (file) => {
      recorder.delete(file);
      return Promise.resolve();
    },
  );
  expect(server).toEqual(["mon.wav", "tue.wav"]);
  expect(recorder.size).toBe(0);
});

test("a failed upload is an error", async () => {
  const upload = () => Promise.reject(new Error("offline"));
  const erase = () => Promise.resolve();
  await expect(emptyRecorder(["mon.wav"], upload, erase)).rejects.toThrow();
});
