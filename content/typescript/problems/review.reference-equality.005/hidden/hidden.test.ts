import { expect, test } from "vitest";
import { addTrack, removeTrack } from "./main";

test("the same song added twice loses only the picked one", () => {
  let list = addTrack([], "Rain", "mina");
  list = addTrack(list, "Sun", "joon");
  list = addTrack(list, "Rain", "mina");
  const left = removeTrack(list, list[2]);
  expect(left.map((track) => track.title)).toEqual(["Rain", "Sun"]);
});
