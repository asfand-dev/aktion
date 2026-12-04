/**
 * `copyTree` copies plain data by hand and falls back to `structuredClone` for
 * everything it cannot copy faithfully.
 */
import { describe, expect, it } from "vitest";
import { copyTree } from "../src/plugin/copy-tree.js";

describe("copyTree", () => {
  it("deep-copies plain objects and arrays without sharing any node", () => {
    const source = { a: [1, { b: "x" }], c: null, d: undefined, e: { f: true } };
    const copy = copyTree(source);
    expect(copy).toEqual(source);
    expect(copy).not.toBe(source);
    expect(copy.a).not.toBe(source.a);
    expect(copy.a[1]).not.toBe(source.a[1]);
    expect("d" in copy).toBe(true);
  });

  it("keeps the named properties of an array", () => {
    const tagged = Object.assign([1, 2], { tag: "named" });
    const copy = copyTree({ list: tagged });
    expect([...copy.list]).toEqual([1, 2]);
    expect((copy.list as unknown as { tag: string }).tag).toBe("named");
  });

  it("keeps a hole in a sparse array a hole", () => {
    // eslint-disable-next-line no-sparse-arrays
    const copy = copyTree({ list: [1, , 3] });
    expect(1 in copy.list).toBe(false);
    expect(copy.list.length).toBe(3);
  });

  it("copies an own __proto__ key as a key instead of changing the prototype", () => {
    const source = JSON.parse('{"__proto__": {"polluted": true}, "n": 1}') as Record<string, unknown>;
    const copy = copyTree(source);
    expect(Object.getPrototypeOf(copy)).toBe(Object.prototype);
    expect(Object.getOwnPropertyDescriptor(copy, "__proto__")?.value).toEqual({ polluted: true });
    expect(copy.polluted).toBeUndefined();
    expect(copy.n).toBe(1);
  });

  it("keeps a node shared between two parents as one node", () => {
    const shared = { n: 1 };
    const copy = copyTree({ left: shared, right: shared });
    expect(copy.left).toBe(copy.right);
    expect(copy.left).not.toBe(shared);
  });

  it("copies a cycle", () => {
    const loop: { self?: unknown } = {};
    loop.self = loop;
    const copy = copyTree(loop);
    expect(copy.self).toBe(copy);
    expect(copy).not.toBe(loop);
  });

  it("keeps a Map and a Date", () => {
    const copy = copyTree({ m: new Map([["k", 1]]), d: new Date(5) });
    expect(copy.m.get("k")).toBe(1);
    expect(copy.d.getTime()).toBe(5);
  });

  it("throws for what structuredClone cannot copy", () => {
    expect(() => copyTree({ fn: () => 1 })).toThrow();
  });
});
