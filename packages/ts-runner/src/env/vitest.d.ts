// 테스트 파일이 쓸 수 있는 만큼만 적은 vitest. 비교는 진짜 @vitest/expect가 한다 (src/exec.ts).
// 여기 없는 것(test.each, vi.fn, beforeEach 등)은 타입 오류가 된다.
declare module "vitest" {
  type Body = () => void | Promise<void>;
  export function test(name: string, body: Body): void;
  export function it(name: string, body: Body): void;
  export function describe(name: string, body: () => void): void;

  interface Matchers<R> {
    readonly not: Matchers<R>;
    toBe(expected: unknown): R;
    toEqual(expected: unknown): R;
    toStrictEqual(expected: unknown): R;
    toMatchObject(expected: object): R;
    toBeUndefined(): R;
    toBeDefined(): R;
    toBeNull(): R;
    toBeNaN(): R;
    toBeTruthy(): R;
    toBeFalsy(): R;
    toBeGreaterThan(expected: number | bigint): R;
    toBeGreaterThanOrEqual(expected: number | bigint): R;
    toBeLessThan(expected: number | bigint): R;
    toBeLessThanOrEqual(expected: number | bigint): R;
    toBeCloseTo(expected: number, digits?: number): R;
    toBeInstanceOf(expected: unknown): R;
    toContain(item: unknown): R;
    toContainEqual(item: unknown): R;
    toHaveLength(length: number): R;
    toHaveProperty(path: string | (string | number)[], value?: unknown): R;
    toMatch(expected: string | RegExp): R;
    toThrow(expected?: string | RegExp | Error | (new (...args: never[]) => Error)): R;
  }
  interface Assertion extends Matchers<void> {
    readonly resolves: Matchers<Promise<void>>;
    readonly rejects: Matchers<Promise<void>>;
  }
  interface Expect {
    (actual: unknown, message?: string): Assertion;
    // 값 자리에 쓰는 것. 무엇과도 비교되므로 타입은 unknown이다.
    any(type: unknown): unknown;
    anything(): unknown;
    objectContaining(expected: object): unknown;
    arrayContaining(expected: unknown[]): unknown;
    stringContaining(expected: string): unknown;
  }
  export const expect: Expect;
}
