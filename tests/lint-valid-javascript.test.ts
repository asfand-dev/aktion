/**
 * The valid-JavaScript warnings W201-W208: source Aktion accepts although a
 * JavaScript module rejects it (or reads it differently). Each lint has cases that
 * fire, with their position, and cases that must stay quiet; `{ validJavaScript:
 * false }` silences all of them, and none of them changes the parse.
 */

import { describe, expect, it } from "vitest";
import { getDiagnostics, getLintWarnings } from "../src/tooling/language-service.js";
import { defaultLibrary } from "../src/library/index.js";
import { formatProgram, structuralFingerprint } from "../src/tooling/formatter.js";
import { parse } from "../src/parser/index.js";

const OFF = { validJavaScript: false } as const;
/** `code@line:column` of every W2xx warning. */
const codes = (src: string): string[] =>
  getLintWarnings(src, undefined, { bareDeclarations: false }).filter((w) => w.code !== undefined).map((w) => `${w.code}@${w.line}:${w.column}`);

describe("W201 top-level return", () => {
  it("flags a return outside every function", () => {
    expect(codes("const a = 1\nreturn a\n")).toEqual(["W201@2:1"]);
  });
  it("stays quiet for a return inside a function, an arrow and an effect", () => {
    expect(codes("function f() { return 1 }\nconst g = () => { return 2 }\n$effect(() => { return 3 }, [])\n")).toEqual([]);
  });
});

describe("W202 stray break / continue", () => {
  it.each([
    ["break in a function", "function f() {\n  break\n}\n", ["W202@2:3"]],
    ["continue in a function", "function f() {\n  continue\n}\n", ["W202@2:3"]],
    ["break at the top level", "break\n", ["W202@1:1"]],
    ["continue in a switch (not a loop)", "function f(x) {\n  switch (x) {\n    case 1:\n      continue\n  }\n}\n", ["W202@4:7"]],
    ["break in an arrow inside a loop", "function f(xs) {\n  for (const x of xs) {\n    const g = () => { break }\n  }\n}\n", ["W202@3:23"]],
  ])("flags %s", (_n, src, expected) => {
    expect(codes(src)).toEqual(expected);
  });
  it.each([
    ["break in a for-of", "function f(xs) { for (const x of xs) { break } }\n"],
    ["continue in a while", "function f() { while (true) { continue } }\n"],
    ["break in a switch", "function f(x) { switch (x) { case 1: break } }\n"],
    ["continue in a loop inside a switch", "function f(x, xs) { switch (x) { case 1: for (const y of xs) { continue } } }\n"],
    ["break in an if inside a do-while", "function f() { do { if (true) { break } } while (false) }\n"],
  ])("stays quiet for %s", (_n, src) => {
    expect(codes(src)).toEqual([]);
  });
});

describe("W203 duplicate declaration", () => {
  it.each([
    ["two lets", "let a = 1\nlet a = 2\n", ["W203@2:1"]],
    ["let then const", "const a = 1\nlet a = 2\n", ["W203@2:1"]],
    ["two atoms", "let $n = 1\nlet $n = 2\n", ["W203@2:1"]],
    ["one statement, two declarators", "let a = 1, a = 2\n", ["W203@1:12"]],
    ["let and var", "var a = 1\nlet a = 2\n", ["W203@2:1"]],
    ["two top-level functions (lexical in a module)", "function f() {}\nfunction f() {}\n", ["W203@2:1"]],
    ["a let beside an import", 'import { a } from "./m.aktion"\nlet a = 1\n', ["W203@2:1"]],
    ["a destructured name twice", "let { a } = x\nconst a = 2\n", ["W203@2:1"]],
    ["inside a block", "function g(c) {\n  if (c) {\n    let v = 1\n    let v = 2\n  }\n}\n", ["W203@4:5"]],
    ["a parameter and a let", "function f(a) {\n  let a = 1\n}\n", ["W203@2:3"]],
    ["inside one switch", "function f(x) {\n  switch (x) {\n    case 1:\n      let q = 1\n      break\n    case 2:\n      let q = 2\n  }\n}\n", ["W203@7:7"]],
  ])("flags %s", (_n, src, expected) => {
    expect(codes(src)).toEqual(expected);
  });
  it.each([
    ["the same name in two functions", "function a() { let x = 1 }\nfunction b() { let x = 2 }\n"],
    ["the same name in sibling blocks", "function f(c) { if (c) { let v = 1 } else { let v = 2 } }\n"],
    ["a shadowing inner block", "function f() { let v = 1\n if (true) { let v = 2 } }\n"],
    ["two vars", "function f() { var v = 1\n var v = 2 }\n"],
    ["a `$x` and an `x`", "let x = 1\nlet $x = 2\n"],
    ["a repeated top-level write (a set-once declaration, not a declaration)", "$n = 1\n$n = 2\n"],
    ["a function parameter shadowed by a nested lambda's let", "function f(a) { return () => { let a = 1 } }\n"],
  ])("stays quiet for %s", (_n, src) => {
    expect(codes(src)).toEqual([]);
  });
});

describe("W204 await outside async", () => {
  it("flags an await in a plain function, an arrow and an effect", () => {
    expect(codes("function f() {\n  await g()\n}\n")).toEqual(["W204@2:3"]);
    expect(codes("const h = () => { await g() }\n")).toEqual(["W204@1:19"]);
    expect(codes("$effect(() => {\n  await g()\n}, [])\n")).toEqual(["W204@2:3"]);
  });
  it("stays quiet in an async function, an exported async function and at the module top level", () => {
    expect(codes("async function f() {\n  await g()\n}\n")).toEqual([]);
    expect(codes("export async function f() {\n  await g()\n}\n")).toEqual([]);
    expect(codes("await g()\n")).toEqual([]);
  });
  it("an arrow inside an async function is not async", () => {
    expect(codes("async function f() {\n  const h = () => { await g() }\n}\n")).toEqual(["W204@2:21"]);
  });
});

describe("W204 advice follows the enclosing function", () => {
  const w204 = (src: string): string[] =>
    getLintWarnings(src, undefined, { bareDeclarations: false }).filter((w) => w.code === "W204").map((w) => w.message);
  const MARK_ASYNC = "Mark the enclosing function `async`";
  const USE_THEN = "chain Promises with `.then(...)`";
  it.each([
    ["a function declaration", "function f() {\n  await g()\n}\n", MARK_ASYNC, USE_THEN],
    ["an arrow", "const h = () => { await g() }\n", USE_THEN, MARK_ASYNC],
    ["an $effect callback", "$effect(() => {\n  await g()\n}, [])\n", USE_THEN, MARK_ASYNC],
    ["an arrow inside an async function", "async function f() {\n  const h = () => { await g() }\n}\n", USE_THEN, MARK_ASYNC],
    ["a method shorthand", "const o = { m() { await g() } }\n", USE_THEN, MARK_ASYNC],
    ["a function expression", "const o = { m: function() { await g() } }\n", USE_THEN, MARK_ASYNC],
  ])("%s gets the matching advice", (_n, src, present, absent) => {
    const messages = w204(src);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain(present);
    expect(messages[0]).not.toContain(absent);
  });
  it("a function declaration nested in an arrow gets the declaration advice", () => {
    expect(w204("const h = () => {\n  function k() { await g() }\n}\n")[0]).toContain(MARK_ASYNC);
  });
  it("the suggested `.then` rewrite parses cleanly and raises no warning", () => {
    const src = "const h = (u) => fetch(u).then((r) => r.json()).then((d) => { $x = d })\n$effect(() => {\n  fetch(\"/a\").then((r) => r)\n}, [])\n";
    expect(codes(src)).toEqual([]);
    expect(getDiagnostics(src, defaultLibrary, { bareDeclarations: false }).filter((d) => d.code !== undefined)).toEqual([]);
  });
  it("rejects an async arrow, so the arrow advice is the only fix", () => {
    const errors = getDiagnostics("const h = async () => { await g() }\n", defaultLibrary);
    expect(errors.some((d) => d.message.includes("`async` arrow functions are not supported"))).toBe(true);
  });
});

describe("`async function` survives parsing and formatting", () => {
  it("is kept by the formatter and recorded in the tree", () => {
    const source = "async function f() {\n  await g()\n}\n\nexport async function h() {\n  return 1\n}\n";
    expect((parse(source).statements[0] as { async?: boolean }).async).toBe(true);
    const out = formatProgram(source);
    expect(out.warnings).toBeUndefined();
    expect(out.formatted).toBe(source);
    expect(structuralFingerprint(parse(out.formatted))).toBe(structuralFingerprint(parse(source)));
  });
  it("is kept on a component-shaped function too", () => {
    const source = 'async function Card() {\n  return Text("x")\n}\n';
    expect((parse(source).statements[0] as { kind: string; async?: boolean })).toMatchObject({ kind: "ComponentDeclaration", async: true });
    const out = formatProgram(source);
    expect(out.warnings).toBeUndefined();
    expect(out.formatted).toBe(source);
  });
  it("a plain function carries no async field", () => {
    expect("async" in (parse("function f() {}\n").statements[0] as object)).toBe(false);
  });
});

describe("W205 delete of a variable", () => {
  it("flags `delete x`", () => {
    expect(codes("function f(x) {\n  delete x\n}\n")).toEqual(["W205@2:3"]);
  });
  it("stays quiet for `delete obj.key` and `delete obj[k]`", () => {
    expect(codes("function f(o, k) { delete o.a\n delete o[k] }\n")).toEqual([]);
  });
});

describe("W206 legacy octal", () => {
  it.each([
    ["010", "x = 010\n", ["W206@1:5"], /octal 8, Aktion as the decimal 10/],
    ["08", "x = 08\n", ["W206@1:5"], /decimal 8 only in sloppy mode/],
    ["in an expression", "x = 1 + 0777\n", ["W206@1:9"], /octal 511/],
  ])("flags %s", (_n, src, expected, message) => {
    expect(codes(src)).toEqual(expected);
    expect(getLintWarnings(src, undefined, { bareDeclarations: false })[0]!.message).toMatch(message);
  });
  it("stays quiet for 0, 0.5, 0o10, 10 and digits inside strings and comments", () => {
    expect(codes('x = 0\ny = 0.5\nz = 0o10\nw = 10\ns = "010" // 010\nq = 0x1F\n')).toEqual([]);
  });
});

describe("W207 assignment to an optional chain", () => {
  it.each([
    ["a?.b = 1", "a?.b = 1\n", ["W207@1:6"]],
    ["a?.b.c += 1", "a?.b.c += 1\n", ["W207@1:8"]],
    ["a?.b++", "function f(a) { a?.b++ }\n", ["W207@1:21"]],
  ])("flags %s", (_n, src, expected) => {
    expect(codes(src)).toEqual(expected);
  });
  it("stays quiet for a plain member write and an optional read", () => {
    expect(codes("a.b = 1\nx = a?.b\nf?.(1)\n")).toEqual([]);
  });
});

describe("W208 a line starting with a negative number", () => {
  it("flags `-1` after an unterminated statement", () => {
    expect(codes("const a = 1\n-1\n")).toEqual(["W208@2:1"]);
    expect(codes("const a = b\n-1\n")).toEqual(["W208@2:1"]);
    expect(codes("x = f(1)\n-2.5\n")).toEqual(["W208@2:1"]);
  });
  it("says what JavaScript would do", () => {
    const [w] = getLintWarnings("const a = 1\n-1\n", undefined, { bareDeclarations: false });
    expect(w!.message).toMatch(/subtraction/);
    expect(w!.message).toMatch(/`a⏎-1` is `a - 1`/);
  });
  it("stays quiet after `;`, after a block statement, and where Aktion continues the line as JavaScript does", () => {
    expect(codes("const a = 1;\n-1\n")).toEqual([]);
    expect(codes("function f() {}\n-1\n")).toEqual([]);
    expect(codes("const a = b\n-c\n")).toEqual([]);
    expect(codes("const a = b\n+1\n")).toEqual([]);
    expect(codes("const a = b\n- 1\n")).toEqual([]);
    expect(codes("const a = 1 - 1\n")).toEqual([]);
  });
  it("is still a statement of its own, which is the point of the warning", () => {
    expect(parse("const a = 1\n-1\n").statements).toHaveLength(2);
  });
  it("keeps flagging `(`, `[` and a template line, without a code", () => {
    const [w] = getLintWarnings("f(1)\n(2)\n", undefined, { bareDeclarations: false });
    expect(w!.code).toBeUndefined();
  });
});

describe("the switch and the severity", () => {
  const src = "return 1\nbreak\nlet a = 1\nlet a = 2\nfunction f() { await g() }\nfunction h(v) { delete v }\nx = 010\ny?.z = 1\nconst b = 1\n-1\n";
  it("reports every code once, as warnings, with a code", () => {
    const all = getLintWarnings(src, defaultLibrary, { bareDeclarations: false }).filter((w) => w.code !== undefined);
    expect([...new Set(all.map((w) => w.code))].sort()).toEqual(["W201", "W202", "W203", "W204", "W205", "W206", "W207", "W208"]);
    expect(all.every((w) => w.severity === "warning")).toBe(true);
  });
  it("is part of getDiagnostics and never an error", () => {
    expect(getDiagnostics(src, defaultLibrary, { bareDeclarations: false }).filter((d) => d.code !== undefined)).toHaveLength(
      getLintWarnings(src, defaultLibrary, { bareDeclarations: false }).filter((d) => d.code !== undefined).length,
    );
    expect(parse(src).errors).toEqual([]);
  });
  it("`validJavaScript: false` leaves out W201-W207; W208 belongs to continuation-line, which stays on", () => {
    const off = getLintWarnings(src, defaultLibrary, { ...OFF, bareDeclarations: false });
    expect(off.filter((w) => w.code !== undefined).map((w) => w.code)).toEqual(["W208"]);
  });
});
