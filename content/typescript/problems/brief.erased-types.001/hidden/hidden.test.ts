import { expect, test } from "vitest";
import { parcelFee } from "./main";

test("a parcel that was not weighed gets no fee", () => {
  expect(() => parcelFee('{"trackingNo": "A-106", "grams": null}')).toThrow();
  expect(() => parcelFee('{"trackingNo": "A-107"}')).toThrow();
});
