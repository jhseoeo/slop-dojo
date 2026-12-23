import { expect, test } from "vitest";
import { addTrack, removeTrack } from "./main";

test("a track goes to the end", () => {
  const list = addTrack([{ title: "Rain", artist: "mina" }], "Sun", "joon");
  expect(list.map((track) => track.title)).toEqual(["Rain", "Sun"]);
});

test("the picked track is removed", () => {
  const list = addTrack(addTrack([], "Rain", "mina"), "Sun", "joon");
  expect(removeTrack(list, list[0])).toEqual([
    { title: "Sun", artist: "joon" },
  ]);
});
