/**
 * The cache in `validateProgramSchema`: mounting the same compiled program again
 * must not re-walk its tree, and it must not change any answer.
 */
import { describe, expect, it } from "vitest";
import { validateProgramSchema } from "../src/library/validate.js";
import { defaultLibrary } from "../src/library/index.js";
import { parse } from "../src/parser/index.js";

const source = 'Button("Go", { tone: "magic" })\n$app(Text("x"))';

describe("validateProgramSchema cache", () => {
  it("returns equal errors on every call", () => {
    const program = parse(source);
    const first = validateProgramSchema(program, defaultLibrary);
    expect(first.length).toBeGreaterThan(0);
    expect(validateProgramSchema(program, defaultLibrary)).toEqual(first);
    expect(validateProgramSchema(program, defaultLibrary)).toEqual(first);
  });

  it("hands out a fresh array each time, so a caller truncating one cannot corrupt the next", () => {
    const program = parse(source);
    const first = validateProgramSchema(program, defaultLibrary);
    const expected = [...first];
    first.length = 0;
    const second = validateProgramSchema(program, defaultLibrary);
    expect(second).toEqual(expected);
    second.length = 0;
    expect(validateProgramSchema(program, defaultLibrary)).toEqual(expected);
  });

  it("is keyed by library: a different library revalidates", () => {
    const program = parse(source);
    const strict = validateProgramSchema(program, defaultLibrary);
    const empty = validateProgramSchema(program, { ...defaultLibrary, components: [] });
    expect(empty).not.toEqual(strict);
    expect(validateProgramSchema(program, defaultLibrary)).toEqual(strict);
  });

  it("revalidates a program with other statements", () => {
    const bad = validateProgramSchema(parse(source), defaultLibrary);
    const good = validateProgramSchema(parse('$app(Text("x"))'), defaultLibrary);
    expect(bad.length).toBeGreaterThan(0);
    expect(good).toEqual([]);
  });
});
