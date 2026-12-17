/**
 * An arrow body that is one assignment in parentheses (`() => ($x = 1)`, the
 * form Prettier writes for `() => $x = 1`) means the same as the bare body.
 * Every other assignment inside an expression is still an error.
 */
import { afterEach, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { format } from "prettier";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "../src/parser/index.js";
import { formatProgram, printProgram } from "../src/tooling/formatter.js";
import { cleanup, flush, render } from "../src/testing/index.js";

afterEach(() => cleanup());

/** The program's tree without source positions. */
function shape(source: string): string {
  const program = parse(source);
  expect(program.errors).toEqual([]);
  return JSON.stringify(program.statements, (key, value) => (key === "loc" ? undefined : value));
}

describe("parenthesised assignment as an arrow body", () => {
  it.each([
    ["() => ($x = 1)", "() => $x = 1"],
    ["(k, v) => ($form = { ...$form, [k]: v })", "(k, v) => $form = { ...$form, [k]: v }"],
    ["() => ($n += 2)", "() => $n += 2"],
    ["() => ($n ??= 2)", "() => $n ??= 2"],
    ["() => (o.a = 1)", "() => o.a = 1"],
    ["() => (o[i] -= 1)", "() => o[i] -= 1"],
    ["() => (\n  $x = 1\n)", "() => $x = 1"],
  ])("%s parses like %s", (parenthesised, bare) => {
    expect(shape(`f = ${parenthesised}\n`)).toBe(shape(`f = ${bare}\n`));
  });

  it("parses in an object property, a call argument and before the next statement", () => {
    expect(parse("x = { onClick: () => ($n += 1), b: 2 }\ng(() => ($x = 1), 2)\nh = 3\n").errors).toEqual([]);
  });

  it.each([
    ["a chained assignment", "f = () => ($a = $b = 1)"],
    ["an operator after the parentheses", "f = () => ($x = 1) + 2"],
    ["a member access after the parentheses", "f = () => ($x = 1).a"],
    ["a call after the parentheses", "f = () => ($x = 1)(2)"],
    ["an assignment outside an arrow body", "y = ($x = 1)"],
    ["an assignment as a call argument", "g(($x = 1))"],
    ["an assignment inside a larger expression", "f = () => 1 + ($x = 1)"],
    ["an assignment inside a nested call", "f = () => g(($x = 1))"],
    ["a destructuring target", "f = () => ([a] = [1])"],
  ])("still rejects %s", (_name, source) => {
    const { errors } = parse(`${source}\n`);
    expect(errors.length).toBeGreaterThan(0);
  });

  it("keeps the error message for an assignment inside an expression", () => {
    expect(parse("f = () => ($x = 1) + 2\n").errors[0]!.message).toContain("Assignment inside an expression");
  });

  it("formats to the bare body and keeps the program", () => {
    const { formatted, errors } = formatProgram("f = (k, v) => ($form = { ...$form, [k]: v });\n");
    expect(errors).toEqual([]);
    expect(formatted).toBe("f = (k, v) => $form = { ...$form, [k]: v }\n");
    expect(formatProgram(formatted).formatted).toBe(formatted);
  });

  it("runs the assignment from a handler, like the bare body", async () => {
    const screen = render(`
      let $n = 0
      $app(Column([
        Button("Add", { onClick: () => ($n += 2) }),
        Button("Set", { onClick: () => ($n = $n * 10) }),
        Text("n=" + $n)
      ]))
    `);
    await flush();
    await screen.click("Add");
    await flush();
    await screen.click("Set");
    await flush();
    expect(screen.state.get("n")).toBe(20);
  });
});

/** Prettier (parser babel, width 120) over every committed `.aktion` program. */
/** The innermost expression of `depth` nested arrow bodies, or `null` if a level is not a lambda. */
function innermostBody(source: string, depth: number): { kind: string; name?: string } | null {
  const program = parse(source);
  expect(program.errors).toEqual([]);
  let node = (program.statements[0] as unknown as { expression: { kind: string; body?: unknown } }).expression;
  for (let level = 0; level < depth; level += 1) {
    if (node.kind !== "Lambda") return null;
    node = node.body as typeof node;
  }
  return node as { kind: string; name?: string };
}

describe("deeply nested arrow bodies stay linear", () => {
  // Parsing a body twice per level made these 2^depth: depth 19 took 0.3 to 1.9 s and each level doubled it.
  // The bound is far above the linear cost (a few ms) and far below the exponential one.
  const BOUND_MS = 3000;
  const nest = (open: string, inner: string, depth: number): string =>
    `f = ${open.repeat(depth)}${inner}${")".repeat(depth)}\n`;

  it.each([
    ["x => (x => (… y))", "x => (", "y", "Identifier"],
    ["() => (() => (… y))", "() => (", "y", "Identifier"],
    ["() => (() => (… $x = 1))", "() => (", "$x = 1", "BuiltinCall"],
  ])("%s", (_name, open, inner, kind) => {
    for (const depth of [24, 60, 100]) {
      const source = `f = ${open.repeat(depth)}${inner}${")".repeat(depth)}\n`;
      const started = performance.now();
      const body = innermostBody(source, depth);
      expect(performance.now() - started).toBeLessThan(BOUND_MS);
      expect(body?.kind).toBe(kind);
      if (kind === "BuiltinCall") expect(body?.name).toBe("__rui_assign__");
    }
  });

  it("a deep chain whose every level fails the parenthesised-assignment check", () => {
    // `(a = …).x` is not an arrow body: each level must be rejected without a trial parse.
    const depth = 24;
    const source = `f = ${"() => (a = ".repeat(depth)}1${").x".repeat(depth)}\n`;
    const started = performance.now();
    parse(source);
    expect(performance.now() - started).toBeLessThan(BOUND_MS);
  });

  it("a deep chain of erroring bodies reports its error in bounded time", () => {
    const depth = 24;
    const source = `f = ${"() => (a[() => (a = ".repeat(depth)}1 +${")] = 1)".repeat(depth)}\n`;
    const started = performance.now();
    expect(parse(source).errors.length).toBeGreaterThan(0);
    expect(performance.now() - started).toBeLessThan(BOUND_MS);
  });

  it("a run of 200 plain parentheses and a wide list of 5000 assignments", () => {
    const started = performance.now();
    expect(parse(nest("(", "y", 200)).errors).toEqual([]);
    const wide = `f = [${Array.from({ length: 5000 }, () => "() => ($x = 1)").join(", ")}]\n`;
    expect(parse(wide).errors).toEqual([]);
    expect(performance.now() - started).toBeLessThan(BOUND_MS);
  });

  it("keeps the errors of bodies that are not a parenthesised assignment", () => {
    for (const source of ["f = () => ($x = 1) + 2\n", "f = () => ($x = 1).a\n", "f = () => (1 = 2)\n", "f = () => ($x = 1, 2)\n"]) {
      expect(parse(source).errors.length, source).toBeGreaterThan(0);
    }
  });
});

describe("Prettier round trip over the repo's programs", () => {
  const files = execFileSync("git", ["ls-files", "*.aktion"], { cwd: join(__dirname, ".."), encoding: "utf8" })
    .split("\n").filter(Boolean);

  it("every program Prettier accepts parses again to the same program", async () => {
    const failures: string[] = [];
    const rejected: string[] = [];
    for (const file of files) {
      const source = readFileSync(join(__dirname, "..", file), "utf8");
      let pretty: string;
      try {
        pretty = await format(source, { parser: "babel", printWidth: 120 });
      } catch {
        rejected.push(file); // Prettier cannot read the file at all (the bare `export NAME = …` form)
        continue;
      }
      const again = parse(pretty);
      if (again.errors.length > 0 || printProgram(again) !== printProgram(parse(source))) failures.push(file);
    }
    expect(failures).toEqual([]);
    // Only the templates that still use the bare `export NAME = …` declaration are beyond Prettier.
    expect(rejected.every((file) => file.startsWith("create-aktion/template/"))).toBe(true);
    expect(rejected.length).toBeLessThanOrEqual(8);
  }, 120_000);
});
