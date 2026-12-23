import { expect, test } from "vitest";
import { parcelFee } from "./main";

test("up to 1 kg costs the base fee", () => {
  expect(parcelFee('{"trackingNo": "A-102", "grams": 850}')).toBe(4000);
  expect(parcelFee('{"trackingNo": "A-103", "grams": 1000}')).toBe(4000);
});

test("every started 500 g over 1 kg adds 700", () => {
  expect(parcelFee('{"trackingNo": "A-104", "grams": 1001}')).toBe(4700);
  expect(parcelFee('{"trackingNo": "A-105", "grams": 2000}')).toBe(5400);
});
