/**
 * The per-module compile cache behind `compileAktionSource`: invisible apart
 * from speed.
 */
import { afterAll, describe, expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { compileAktionSource } from "../src/plugin/index.js";
import { aktionFrontend, type ModuleFrontend } from "../src/compiler/index.js";
import { renderCompiled, cleanup, flush } from "../src/testing/index.js";

const dir = mkdtempSync(join(tmpdir(), "aktion-module-cache-"));
const write = (name: string, source: string): string => {
  const path = join(dir, name);
  writeFileSync(path, source, "utf8");
  return path;
};
afterAll(() => cleanup());

/** `aktionFrontend` that counts how many times each module path was really compiled. */
function countingFrontend(): { frontend: ModuleFrontend; compiled: (suffix: string) => number } {
  const paths: string[] = [];
  const frontend: ModuleFrontend = {
    language: "aktion",
    compile(source, path) {
      paths.push(path);
      return aktionFrontend.compile(source, path);
    },
  };
  return { frontend, compiled: (suffix) => paths.filter((path) => path.endsWith(suffix)).length };
}

describe("compileAktionSource module cache", () => {
  const probe = (imports: string, body: string, options = {}) =>
    compileAktionSource(`${imports}\n$app(${body})`, join(dir, "__probe__.aktion"), { root: dir, ...options });

  it("gives identical programs with the cache on and off", () => {
    write("lib.aktion", 'export const greet = n => "hi " + n\n');
    const imports = 'import {greet} from "./lib.aktion"';
    probe(imports, 'Text(greet("a"))');
    const cached = probe(imports, 'Text(greet("a"))');
    const fresh = probe(imports, 'Text(greet("a"))', { moduleCache: false });
    expect(cached.program).toEqual(fresh.program);
    expect(cached.source).toBe(fresh.source);
  });

  it("re-parses an imported module when its text changes", async () => {
    write("changing.aktion", 'export const v = () => "one"\n');
    const imports = 'import {v} from "./changing.aktion"';
    const first = probe(imports, "Text(v())");
    write("changing.aktion", 'export const v = () => "two"\n');
    const second = probe(imports, "Text(v())");
    expect(first.source).toContain("one");
    expect(second.source).toContain("two");
    expect(second.source).not.toContain("one");
    const screen = renderCompiled(second);
    await flush();
    expect(screen.getByText("two")).toBeTruthy();
    cleanup();
  });

  it("parses an unchanged imported module once, and hands each link its own copy", () => {
    write("shared.aktion", 'export const s = () => "shared"\n');
    const imports = 'import {s} from "./shared.aktion"';
    const counting = countingFrontend();
    const options = { frontends: { aktion: counting.frontend } };
    probe(imports, "Text(s())", options);
    const afterFirst = counting.compiled("shared.aktion");
    expect(afterFirst).toBe(1);
    const a = probe(imports, "Text(s())", options);
    const b = probe(imports, "Text(s())", options);
    expect(counting.compiled("shared.aktion")).toBe(afterFirst);
    expect(a.program).not.toBe(b.program);
    expect(a.program.statements).not.toBe(b.program.statements);
    (a.program.statements as unknown[]).length = 0;
    expect(b.program.statements.length).toBeGreaterThan(0);
  });

  it("compiles every module again with moduleCache: false", () => {
    write("uncached.aktion", 'export const u = () => "uncached"\n');
    const imports = 'import {u} from "./uncached.aktion"';
    const counting = countingFrontend();
    const options = { frontends: { aktion: counting.frontend }, moduleCache: false };
    probe(imports, "Text(u())", options);
    probe(imports, "Text(u())", options);
    expect(counting.compiled("uncached.aktion")).toBe(2);
  });

  it("reports an error in an imported module on every call", () => {
    write("broken.aktion", "export const x = (\n");
    const run = () => probe('import {x} from "./broken.aktion"', "Text(x)");
    expect(run).toThrow(/failed to compile/);
    expect(run).toThrow(/failed to compile/);
  });
});
