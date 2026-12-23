import { expect, test } from "vitest";
import { playGuide } from "./main";

test("the title comes first, then every line in order", async () => {
  const heard: string[] = [];
  const speak = (text: string) => {
    heard.push(text);
    return Promise.resolve();
  };
  await playGuide({ title: "Moon", lines: ["a", "b", "c"] }, speak);
  expect(heard).toEqual(["Moon", "a", "b", "c"]);
});
