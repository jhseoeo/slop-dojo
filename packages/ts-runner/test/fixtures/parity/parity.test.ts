// 실제 vitest와 이 패키지의 실행기로 함께 돌려 테스트마다 통과·실패가 같은지 본다 (test/parity.test.ts). 일부러 실패하는 것이 섞여 있다.
import { describe, expect, it, test } from "vitest";
import { fails, type Order } from "./main";

const order: Order = { id: 1, tags: ["a", "b"] };

describe("equality", () => {
  test("toEqual ignores undefined keys", () => {
    expect({ ...order, note: undefined }).toEqual(order);
  });
  test("toStrictEqual sees undefined keys", () => {
    expect({ ...order, note: undefined }).toStrictEqual(order);
  });
  test("toBe compares references", () => {
    expect({ ...order }).toBe(order);
  });
  test("toEqual on maps and sets", () => {
    expect(new Map([["a", new Set([1])]])).toEqual(new Map([["a", new Set([1])]]));
  });
  test("toEqual finds a deep difference", () => {
    expect({ a: [{ b: 1 }] }).toEqual({ a: [{ b: 2 }] });
  });
  test("dates", () => {
    expect(new Date(0)).toEqual(new Date(1));
  });
});

describe("matchers", () => {
  it("toContain and toHaveLength", () => {
    expect(order.tags).toContain("a");
    expect(order.tags).toHaveLength(2);
  });
  it("toMatchObject", () => {
    expect(order).toMatchObject({ id: 1 });
  });
  it("objectContaining fails", () => {
    expect(order).toEqual(expect.objectContaining({ id: 2 }));
  });
  it("not", () => {
    expect(1).not.toBe(1);
  });
  it("toBeCloseTo", () => {
    expect(0.1 + 0.2).toBeCloseTo(0.3);
  });
  it("toThrow", () => {
    expect(() => {
      throw new Error("no stock");
    }).toThrow("stock");
  });
  it("toThrow without a throw", () => {
    expect(() => 1).toThrow();
  });
});

describe("async", () => {
  test("rejects", async () => {
    await expect(fails("late")).rejects.toThrow(RangeError);
  });
  test("rejects but it resolved", async () => {
    await expect(Promise.resolve(1)).rejects.toThrow();
  });
  test("an awaited failure", async () => {
    await fails("late");
  });
});

test("throws a string", () => {
  // eslint-disable-next-line @typescript-eslint/only-throw-error
  throw "plain";
});
