/**
 * An `$effect(...)` is keyed at run time by a generated name. The name used to
 * embed the effect's source position (`__effect_L12_C3`), so any reformat of a
 * file rewrote the AST. It is now the effect's ordinal within its module
 * (`__effect_1`, `__effect_2`, …), and the position stays in the declaration's
 * `loc`, which is what error locations and the DevTools label read.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../src/index.js";
import { parse, walk } from "../src/parser/index.js";
import type { EffectDeclaration, Program } from "../src/parser/index.js";
import { structuralFingerprint } from "../src/tooling/formatter.js";
import { linkProgram, type ModuleResolver } from "../src/compiler/linker.js";
import { COMPILED_PROGRAM_VERSION, defineCompiledProgram } from "../src/compiler/runtime.js";
import { installDevtoolsHook, getDevtoolsHook, type DevtoolsEvent, type EffectEvent } from "../src/devtools/index.js";
import { render, cleanup } from "../src/testing/index.js";
import type { AktionElementErrorInfo } from "../src/index.js";

function effectsOf(program: Program): EffectDeclaration[] {
  const found: EffectDeclaration[] = [];
  walk(program, ({ node }) => {
    if (node.kind === "EffectDeclaration") found.push(node);
  });
  return found;
}

const namesOf = (source: string): string[] => effectsOf(parse(source)).map((effect) => effect.name);

/** Every key of `value` that is not layout (positions and comments), as JSON — the AST with nothing but layout removed. */
function withoutLayout(program: Program): string {
  return JSON.stringify(program.statements, (key, value: unknown) =>
    ["loc", "leadingComments", "trailingComments", "innerComments"].includes(key) ? undefined : value,
  );
}

const PROGRAM = [
  "$count = 0",
  '$effect(() => { $count = 1 }, ["mount"])',
  "function Box() {",
  '  $effect(() => { cleanup(() => {}) }, ["unmount"])',
  '  return Text("box")',
  "}",
  "$effect(() => { $count = 2 }, [$count])",
  "$app(Box())",
].join("\n");

describe("generated effect names", () => {
  it("number a module's effects in source order, nested ones included", () => {
    expect(namesOf(PROGRAM)).toEqual(["__effect_1", "__effect_2", "__effect_3"]);
  });

  it("do not depend on where the effect is written", () => {
    const reflowed = [
      "",
      "// a comment moves everything down",
      "$count = 0",
      "",
      "",
      '    $effect(() => {',
      "      $count = 1",
      '    }, ["mount"])',
      "function Box() {",
      "",
      '        $effect(() => { cleanup(() => {}) }, ["unmount"])',
      '  return Text("box")',
      "}",
      "$effect(",
      "  () => { $count = 2 },",
      "  [$count]",
      ")",
      "$app(Box())",
    ].join("\n");
    const before = parse(PROGRAM);
    const after = parse(reflowed);
    expect([...before.errors ?? [], ...after.errors ?? []]).toEqual([]);
    expect(effectsOf(after).map((effect) => effect.name)).toEqual(effectsOf(before).map((effect) => effect.name));
    expect(withoutLayout(after)).toBe(withoutLayout(before));
    expect(structuralFingerprint(after)).toBe(structuralFingerprint(before));
    // The position did move, and is still recorded where it always was.
    expect(effectsOf(before).map((effect) => effect.loc)).toEqual([
      { line: 2, column: 1 },
      { line: 4, column: 3 },
      { line: 7, column: 1 },
    ]);
    expect(effectsOf(after)[0]!.loc).toEqual({ line: 6, column: 5 });
  });

  it("restart at 1 for every parse and stay stable while a program streams in", () => {
    expect(namesOf(PROGRAM)).toEqual(namesOf(PROGRAM));
    const prefix = namesOf(PROGRAM.slice(0, PROGRAM.indexOf("function Box")));
    expect(prefix).toEqual(["__effect_1"]);
    expect(namesOf(PROGRAM).slice(0, prefix.length)).toEqual(prefix);
  });

  it("give a program without effects no name at all", () => {
    expect(effectsOf(parse('$app(Text("x"))'))).toEqual([]);
  });

  it("stay unique across a linked module graph, per module", () => {
    const files: Record<string, string> = {
      "/app.aktion": 'import { setup } from "./a.aktion"\n$effect(() => { setup() }, ["mount"])\n$effect(() => {}, ["mount"])\n$app(Text("x"))',
      "/a.aktion": 'export function setup() {}\n$effect(() => {}, ["mount"])\n$effect(() => {}, ["mount"])',
    };
    const resolver: ModuleResolver = {
      resolve: (spec) => `/${spec.replace(/^\.\//, "")}`,
      load: (path) => files[path]!,
    };
    const { program } = linkProgram(files["/app.aktion"]!, "/app.aktion", resolver);
    const names = effectsOf(program).map((effect) => effect.name);
    expect(names).toHaveLength(4);
    expect(new Set(names).size).toBe(4);
    expect(names.filter((name) => /^__effect_\d+$/.test(name))).toEqual(["__effect_1", "__effect_2"]);
    expect(names.filter((name) => /^__effect_a\d+_\d+$/.test(name))).toHaveLength(2);
  });
});

describe("generated effect names across the repo's own programs", () => {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir)) {
      if (["node_modules", "dist", ".git", "fixtures"].includes(entry)) continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith(".aktion")) files.push(full);
    }
  };
  walk(join(__dirname, "..", "docs"));
  walk(join(__dirname, "..", "create-aktion", "template"));

  it("are the ordinals 1..n in every demo and template, whatever their positions", () => {
    let withEffects = 0;
    for (const file of files) {
      const names = namesOf(readFileSync(file, "utf8"));
      if (names.length > 0) withEffects += 1;
      expect(names, file).toEqual(names.map((_, index) => `__effect_${index + 1}`));
    }
    expect(withEffects).toBeGreaterThan(10);
  });
});

describe("what the runtime does with the names", () => {
  let reports: AktionElementErrorInfo[];
  beforeEach(() => {
    reports = [];
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = "";
    const hook = getDevtoolsHook();
    if (hook) {
      hook.apps.clear();
      hook.buffer.length = 0;
    }
  });

  const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

  it("runs every effect once, however many share a position in different modules", async () => {
    const screen = render(
      ["$a = 0", "$b = 0", '$effect(() => { $a = $a + 1 }, ["mount"])', '$effect(() => { $b = $b + 1 }, ["mount"])', '$app(Text(`${$a}-${$b}`))'].join("\n"),
    );
    await flush();
    expect(screen.state.get("a")).toBe(1);
    expect(screen.state.get("b")).toBe(1);
  });

  it("labels an effect in the DevTools timeline with its position, not its ordinal", async () => {
    const hook = installDevtoolsHook();
    const events: DevtoolsEvent[] = [];
    const stop = hook.subscribe((event) => events.push(event));
    render(["$n = 0", "", "", '    $effect(() => { $n = 1 }, ["mount"])', '$app(Text("x"))'].join("\n"));
    await flush();
    stop();
    const mounts = events.filter((event): event is EffectEvent => event.kind === "effect" && event.phase === "mount");
    expect(mounts.map((event) => [event.effectKey, event.label])).toEqual([["__effect_1", "effect @ L4:C5"]]);
  });

  it("reports an effect's error at its file, line and column", async () => {
    const files: Record<string, string> = {
      "/app.aktion": 'import { boot } from "./lib.aktion"\n$n = 0\n$effect(() => { boot() }, ["mount"])\n$app(Text("x"))',
      "/lib.aktion": "export function boot() {}\n\n\n$effect(() => {\n  throw new Error(\"lib effect\")\n}, [\"mount\"])",
    };
    const resolver: ModuleResolver = {
      resolve: (spec) => `/${spec.replace(/^\.\//, "")}`,
      load: (path) => files[path]!,
    };
    const linked = linkProgram(files["/app.aktion"]!, "/app.aktion", resolver);
    const el = document.createElement("aktion-app") as HTMLElement & {
      mountCompiled(compiled: ReturnType<typeof defineCompiledProgram>): void;
      errorHook: ((info: AktionElementErrorInfo) => void) | null;
    };
    document.body.appendChild(el);
    el.errorHook = (info) => reports.push(info);
    el.mountCompiled(
      defineCompiledProgram({
        __aktionCompiled: COMPILED_PROGRAM_VERSION,
        program: linked.program,
        source: files["/app.aktion"]!,
        path: "/app.aktion",
        sourcesContent: linked.modules.map((module) => module.originalSource),
      }),
    );
    await flush();
    await flush();
    const failure = reports.find((report) => report.kind === "effect");
    expect(failure).toBeDefined();
    expect(failure!.location).toMatchObject({ file: "/lib.aktion", line: 5, column: 3 });
  });
});

describe("effects nested in an imported module", () => {
  const resolverFor = (files: Record<string, string>): ModuleResolver => ({
    resolve: (spec) => `/${spec.replace(/^\.\//, "")}`,
    load: (path) => files[path]!,
  });
  const link = (files: Record<string, string>) => linkProgram(files["/app.aktion"]!, "/app.aktion", resolverFor(files));
  const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

  /** A nested effect: written in a function the module calls at its top level, so the runtime registers it globally. */
  const nestedLib = (state: string): string =>
    `export function x() {}\nfunction setup() {\n  $effect(() => { $${state} = $${state} + 1 }, ["mount"])\n}\nsetup()`;
  const entry = (imports: string[]): string =>
    [...imports, "$a = 0", "$b = 0", "$c = 0", '$effect(() => { $a = $a + 1 }, ["mount"])', '$app(Text(`${$a}-${$b}-${$c}`))'].join("\n");

  const mount = async (files: Record<string, string>, onError?: (info: AktionElementErrorInfo) => void) => {
    const linked = link(files);
    const el = document.createElement("aktion-app") as HTMLElement & {
      mountCompiled(compiled: ReturnType<typeof defineCompiledProgram>): void;
      errorHook: ((info: AktionElementErrorInfo) => void) | null;
      context: { state: Map<string, unknown>; effectDecls: Map<string, EffectDeclaration> };
    };
    document.body.appendChild(el);
    if (onError) el.errorHook = onError;
    el.mountCompiled(
      defineCompiledProgram({
        __aktionCompiled: COMPILED_PROGRAM_VERSION,
        program: linked.program,
        source: files["/app.aktion"]!,
        path: "/app.aktion",
        sourcesContent: linked.modules.map((module) => module.originalSource),
      }),
    );
    await flush();
    await flush();
    return { linked, el };
  };

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = "";
    const hook = getDevtoolsHook();
    if (hook) {
      hook.apps.clear();
      hook.buffer.length = 0;
    }
  });

  it("are prefixed like the module's top-level ones, so the entry's effect of the same number survives", async () => {
    const files = {
      "/app.aktion": entry(['import { x } from "./lib.aktion"']),
      "/lib.aktion": nestedLib("b"),
    };
    const { linked, el } = await mount(files);
    const names = effectsOf(linked.program).map((effect) => effect.name);
    expect(names).toHaveLength(2);
    expect(names).toContain("__effect_1");
    expect(names.filter((name) => /^__effect_a\d+_1$/.test(name))).toHaveLength(1);
    expect([...el.context.effectDecls.keys()].sort()).toEqual([...names].sort());
    expect(el.context.state.get("a")).toBe(1);
    expect(el.context.state.get("b")).toBe(1);
  });

  it("do not collide with the nested effects of another imported module", async () => {
    const files = {
      "/app.aktion": entry(['import { x } from "./one.aktion"', 'import { x as y } from "./two.aktion"']),
      "/one.aktion": nestedLib("b"),
      "/two.aktion": nestedLib("c"),
    };
    const { linked, el } = await mount(files);
    const names = effectsOf(linked.program).map((effect) => effect.name);
    expect(names).toHaveLength(3);
    expect(new Set(names).size).toBe(3);
    expect([el.context.state.get("a"), el.context.state.get("b"), el.context.state.get("c")]).toEqual([1, 1, 1]);
  });

  it("prefix an effect at any depth and leave the entry's keys as they were", () => {
    const files = {
      "/app.aktion": 'import { x } from "./lib.aktion"\n$effect(() => {}, ["mount"])\n$app(Text("x"))',
      "/lib.aktion": [
        "export function x() {}",
        '$effect(() => {}, ["mount"])',
        "function outer() {",
        "  if (true) {",
        '    $effect(() => {}, ["mount"])',
        "  }",
        "}",
        '$effect(() => {}, ["mount"])',
      ].join("\n"),
    };
    const names = effectsOf(link(files).program).map((effect) => effect.name);
    expect(names.filter((name) => name === "__effect_1")).toHaveLength(1);
    const prefixed = names.filter((name) => /^__effect_a\d+_\d+$/.test(name));
    expect(prefixed.map((name) => name.replace(/^__effect_a\d+_/, "")).sort()).toEqual(["1", "2", "3"]);
    expect(names).toHaveLength(4);
  });

  it("keep the DevTools label and the error location of a nested effect on its own file and position", async () => {
    const hook = installDevtoolsHook();
    const events: DevtoolsEvent[] = [];
    const stop = hook.subscribe((event) => events.push(event));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const reports: AktionElementErrorInfo[] = [];
    const files = {
      "/app.aktion": entry(['import { x } from "./lib.aktion"']),
      "/lib.aktion": 'export function x() {}\n\nfunction setup() {\n  $effect(() => {\n    throw new Error("nested")\n  }, ["mount"])\n}\nsetup()',
    };
    await mount(files, (info) => reports.push(info));
    stop();
    const mounts = events.filter((event): event is EffectEvent => event.kind === "effect" && event.phase === "mount");
    expect(mounts.map((event) => event.label)).toContain("effect @ L4:C3");
    const failure = reports.find((report) => report.kind === "effect");
    expect(failure!.location).toMatchObject({ file: "/lib.aktion", line: 5 });
  });
});
