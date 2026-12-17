/**
 * Asset imports — `import icon from "./icon.svg" with { type: "text" }` and
 * `with { type: "url" }`: data files an `.aktion` module imports directly. A
 * `text` asset links as a string constant, a `url` asset as the URL the host
 * serves the file from; neither is code, so the closed world is unchanged.
 */
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aktionPlugin, compileAktionSource, createNodeResolver } from "../src/plugin/index.js";
import { linkProgram, linkProject, TEXT_ASSET_MAX_BYTES, assetExtension, isAssetOfType } from "../src/compiler/index.js";
import { formatProgram, structuralFingerprint } from "../src/tooling/formatter.js";
import { parse } from "../src/parser/index.js";
import { findDeclaration, getDefinitionTarget } from "../src/tooling/navigation.js";
import { getDiagnostics } from "../src/language-api.js";
import { defaultLibrary } from "../src/library/index.js";
import { createTypeScriptFrontend } from "../src/plugin/typescript.js";
import { defaultFrontends } from "../src/compiler/frontend.js";
import { cleanup, flush, renderCompiled } from "../src/testing/index.js";
import { aktionDeclarationText } from "../src/plugin/declarations.js";

afterEach(() => cleanup());

const dir = mkdtempSync(join(tmpdir(), "aktion-assets-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const file = (name: string, text: string): string => {
  const path = join(dir, name);
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, text, "utf8");
  return path;
};

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';
file("icons/dot.svg", SVG);
file("icons/notes.txt", "hello\nworld");
file("icons/data.json", '{"a":1}');
file("pics/hero.png", "not really a png");
const entry = join(dir, "entry.aktion");
const link = (source: string) => linkProgram(source, entry, createNodeResolver({ root: dir }));
const errors = (source: string): string[] => link(source).diagnostics.filter((d) => d.severity === "error").map((d) => d.message);

describe("parser", () => {
  it("parses the default asset import and keeps its type", () => {
    const program = parse('import icon from "./icons/dot.svg" with { type: "text" }\n$app(Text(icon))');
    expect(program.errors).toEqual([]);
    const stmt = program.statements[0] as { kind: string; specifiers: unknown[]; attributes?: { type: string } };
    expect(stmt.kind).toBe("Import");
    expect(stmt.attributes).toEqual({ type: "text" });
    expect(stmt.specifiers).toEqual([{ imported: "default", local: "icon" }]);
  });

  it.each([
    ['import icon from "./a.svg"', /names how the file is read/],
    ['import icon from "./a.svg" with { type: "json" }', /Unknown asset type "json"/],
    ['import icon from "./a.svg" with { kind: "text" }', /Only the `type` import attribute/],
    ['import { a } from "./a.aktion" with { type: "text" }', /Import attributes belong to an asset import/],
    ['import { default as icon } from "./a.svg" with { type: "text" }', /The one default import is an asset/],
  ])("rejects %s", (source, message) => {
    expect(parse(source).errors[0]?.message).toMatch(message);
  });

  it("accepts a multi-line attribute list with a trailing comma", () => {
    const program = parse('import icon from "./a.svg" with {\n  type: "url",\n}\n');
    expect(program.errors).toEqual([]);
  });
});

describe("formatter", () => {
  it("round-trips an asset import through the AST-equality guard", () => {
    const source = 'import   icon from "./icons/dot.svg"   with {type:"text"}\nimport hero from "./pics/hero.png" with { type: "url" }\n$app(Text(icon))\n';
    const result = formatProgram(source);
    expect(result.warnings).toBeUndefined();
    expect(result.formatted).toContain('import icon from "./icons/dot.svg" with { type: "text" }');
    expect(result.formatted).toContain('import hero from "./pics/hero.png" with { type: "url" }');
    expect(structuralFingerprint(parse(result.formatted))).toBe(structuralFingerprint(parse(source)));
  });
});

describe("text assets", () => {
  it("links the file's text as a string and renders it through Svg", async () => {
    const app = compileAktionSource(
      'import icon from "./icons/dot.svg" with { type: "text" }\n$app(Svg(icon, "0 0 10 10"))',
      entry,
      { root: dir, config: false },
    );
    const screen = renderCompiled(app);
    await flush();
    expect(screen.shadowRoot.querySelector("svg circle")).not.toBeNull();
  });

  it("keeps the file byte for byte: XML prolog, comment, whitespace and BOM", () => {
    const text = '﻿<?xml version="1.0"?>\n<!-- made by hand -->\n  \n' + SVG + "\n\n";
    file("icons/noisy.svg", text);
    const { program, diagnostics } = link('import icon from "./icons/noisy.svg" with { type: "text" }\nexport const exposed = icon');
    expect(diagnostics).toEqual([]);
    const literals = program.statements.flatMap((s) => (s.kind === "Assignment" && s.expression.kind === "Literal" ? [s.expression.value] : []));
    expect(literals).toContain(text);
  });

  it("shares one constant between two modules that import the same file", () => {
    file("a.aktion", 'import icon from "./icons/dot.svg" with { type: "text" }\nexport const a = icon');
    file("b.aktion", 'import icon from "./icons/dot.svg" with { type: "text" }\nexport const b = icon');
    const result = link('import { a } from "./a.aktion"\nimport { b } from "./b.aktion"\n$app(Text(a + b))');
    expect(result.diagnostics).toEqual([]);
    const copies = result.program.statements.filter((s) => s.kind === "Assignment" && s.expression.kind === "Literal" && s.expression.value === SVG);
    expect(copies).toHaveLength(1);
    expect(result.dependencies.filter((d) => d.endsWith("dot.svg"))).toHaveLength(1);
  });

  it("does not let a private asset binding collide with a local named like it", () => {
    const result = link('import icon from "./icons/dot.svg" with { type: "text" }\n__asset = "mine"\n$app(Text(icon + __asset))');
    expect(result.diagnostics).toEqual([]);
  });

  it("links through an alias into another directory", () => {
    const lib = join(dir, "lib");
    file("lib/icons/star.svg", "<svg><title>star</title></svg>");
    const resolver = createNodeResolver({ root: join(dir, "app"), alias: { "@acme/lib": lib } });
    const result = linkProgram('import star from "@acme/lib/icons/star.svg" with { type: "text" }\nexport const s = star', join(dir, "app", "entry.aktion"), resolver);
    expect(result.diagnostics).toEqual([]);
    expect(result.dependencies).toContain(join(lib, "icons", "star.svg"));
  });

  it("reads .txt and .json as text", () => {
    const result = link('import t from "./icons/notes.txt" with { type: "text" }\nimport j from "./icons/data.json" with { type: "text" }\nexport const both = [t, j]');
    expect(result.diagnostics).toEqual([]);
  });

  it("reports a missing file at the import", () => {
    expect(errors('import icon from "./icons/missing.svg" with { type: "text" }')).toEqual([
      expect.stringContaining('Cannot resolve import "./icons/missing.svg"'),
    ]);
  });

  it("refuses a text asset over the size cap, and accepts one at it", () => {
    file("icons/at-cap.txt", "x".repeat(TEXT_ASSET_MAX_BYTES));
    file("icons/huge.txt", "é".repeat(TEXT_ASSET_MAX_BYTES / 2 + 1));
    expect(errors('import t from "./icons/at-cap.txt" with { type: "text" }')).toEqual([]);
    const [message] = errors('import t from "./icons/huge.txt" with { type: "text" }');
    expect(message).toMatch(/at most 262144 bytes/);
    expect(message).toMatch(/type: "url"/);
  });

  it("refuses an extension the type does not accept, naming the alternative", () => {
    expect(errors('import p from "./pics/hero.png" with { type: "text" }')[0]).toMatch(/cannot be imported with type "text".*Use `with \{ type: "url" \}`/);
    expect(errors('import p from "./icons/notes.txt" with { type: "url" }')[0]).toMatch(/cannot be imported with type "url": it accepts \.png/);
  });

  it("refuses a named or re-exported import of an asset, pointing at the asset form", () => {
    expect(errors('import { x } from "./icons/dot.svg"')[0]).toMatch(/is a \.svg asset, not an Aktion module.*type: "text".*type: "url"/);
    expect(errors('export { x } from "./pics/hero.png"')[0]).toMatch(/is a \.png asset.*type: "url"/);
    expect(errors('export * from "./icons/dot.svg"')).toHaveLength(1);
  });

  it("still refuses native code and points a .json import at the text form", () => {
    file("native.ts", "export const x = 1");
    expect(errors('import { x } from "./native.ts"')[0]).toMatch(/not an Aktion module/);
    expect(errors('import { x } from "./icons/data.json"')[0]).toMatch(/with \{ type: "text" \}/);
  });

  it("reports a diagnostic position in the importing module", () => {
    file("pos.aktion", '\n\nimport t from "./pics/hero.png" with { type: "text" }');
    const result = link('import { x } from "./pos.aktion"');
    const diagnostic = result.diagnostics.find((d) => /cannot be imported/.test(d.message))!;
    expect(diagnostic.line).toBe(3);
    expect(diagnostic.path).toBe(join(dir, "pos.aktion"));
  });
});

describe("url assets", () => {
  it("binds the dev-server path of the file by default and never reads it", () => {
    const result = link('import hero from "./pics/hero.png" with { type: "url" }\nexport const url = hero');
    expect(result.diagnostics).toEqual([]);
    expect(result.program.statements.some((s) => s.kind === "Assignment" && s.expression.kind === "Literal" && s.expression.value === "/pics/hero.png")).toBe(true);
    expect(result.urlAssets).toEqual([join(dir, "pics", "hero.png")]);
    expect(result.dependencies).toEqual([]);
  });

  it("links an in-memory project, where the key is the URL", async () => {
    const result = await linkProject({
      entry: "app.aktion",
      files: { "app.aktion": 'import hero from "./img/hero.png" with { type: "url" }\n$app(Image(hero, "Hero"))' },
    });
    expect(result.diagnostics).toEqual([]);
    expect(result.source).toContain('"img/hero.png"');
  });

  it("fetches a remote text asset for the in-browser linker but never a url asset", async () => {
    const fetched: string[] = [];
    const result = await linkProject({
      entry: "app.aktion",
      files: {
        "app.aktion":
          'import logo from "https://cdn.example/logo.svg" with { type: "text" }\n' +
          'import hero from "https://cdn.example/hero.png" with { type: "url" }\n$app(Col([Svg(logo), Image(hero, "x")]))',
      },
      fetch: async (url) => {
        fetched.push(url);
        return "<svg/>";
      },
    });
    expect(result.diagnostics).toEqual([]);
    expect(fetched).toEqual(["https://cdn.example/logo.svg"]);
    expect(result.source).toContain('"<svg/>"');
    expect(result.source).toContain('"https://cdn.example/hero.png"');
  });

  it("renders an Image whose src is the imported URL (root-relative paths pass the sanitiser)", async () => {
    const app = compileAktionSource('import hero from "./pics/hero.png" with { type: "url" }\n$app(Image(hero, "Hero"))', entry, { root: dir, config: false });
    const screen = renderCompiled(app);
    await flush();
    expect(screen.shadowRoot.querySelector("img")?.getAttribute("src")).toBe("/pics/hero.png");
  });

  it("lets one svg be imported both as text and as a URL", () => {
    const result = link('import svg from "./icons/dot.svg" with { type: "text" }\nimport url from "./icons/dot.svg" with { type: "url" }\nexport const both = [svg, url]');
    expect(result.diagnostics).toEqual([]);
    expect(result.modules.map((m) => m.path)).toContain(join(dir, "icons", "dot.svg?url"));
  });
});

describe("Vite plugin", () => {
  interface Hooks {
    configResolved(c: { command: string; root: string }): void;
    buildStart(this: unknown): Promise<void>;
    transform: { handler(this: unknown, code: string, id: string): Promise<{ code: string } | null> };
  }
  async function transform(source: string, id = entry) {
    const plugin = aktionPlugin({ config: false, typescript: false }) as unknown as Hooks;
    const watched: string[] = [];
    const ctx = {
      addWatchFile: (f: string) => watched.push(f),
      warn: () => undefined,
      error: (e: { message: string }): never => {
        throw Object.assign(new Error(e.message), e);
      },
    };
    plugin.configResolved({ command: "build", root: dir });
    await plugin.buildStart.call(ctx);
    return { out: await plugin.transform.handler.call(ctx, source, id), watched };
  }

  it("watches a text asset so editing it rebuilds the importer", async () => {
    const { watched } = await transform('import icon from "./icons/dot.svg" with { type: "text" }\n$app(Svg(icon))');
    expect(watched).toContain(join(dir, "icons", "dot.svg"));
  });

  it("imports a url asset through Vite's asset pipeline and swaps the placeholder for it", async () => {
    const { out, watched } = await transform('import hero from "./pics/hero.png" with { type: "url" }\n$app(Image(hero, "Hero"))');
    const code = out!.code;
    expect(code).toContain(`import __aktionAssetUrl0 from ${JSON.stringify(join(dir, "pics", "hero.png") + "?url")};`);
    expect(code).toContain("__aktionAssetUrl0");
    expect(code).toContain("__AKTION_ASSET_URL_");
    expect(watched).toEqual([]);
  });

  it("emits no asset code for a program without url assets", async () => {
    const { out } = await transform('import icon from "./icons/dot.svg" with { type: "text" }\n$app(Svg(icon))');
    expect(out!.code).not.toContain("__aktionAssetUrl");
    expect(out!.code).toContain("JSON.parse(");
  });

  it("evaluates the emitted module with the URL Vite hands back", async () => {
    const { out } = await transform('import hero from "./pics/hero.png" with { type: "url" }\n$app(Image(hero, "Hero"))');
    const body = out!.code
      .replace(/import \{ defineCompiledProgram \} from "[^"]*";/, "")
      .replace(/import __aktionAssetUrl0 from "[^"]*";/, 'const __aktionAssetUrl0 = "/assets/hero-ab12cd.png";')
      .replace("export default", "return");
    const compiled = new Function("defineCompiledProgram", body)((x: unknown) => x) as { program: { statements: unknown[] }; source: string };
    expect(JSON.stringify(compiled.program)).toContain("/assets/hero-ab12cd.png");
    expect(JSON.stringify(compiled.program)).not.toContain("__AKTION_ASSET_URL_");
    expect(compiled.source).toContain('"/assets/hero-ab12cd.png"');
    expect(compiled.source).not.toContain("__AKTION_ASSET_URL_");
  });
});

describe("Vite plugin: placeholder safety", () => {
  const HERO = 'import hero from "./pics/hero.png" with { type: "url" }\n';
  type Hooks = {
    configResolved(c: { command: string; root: string }): void;
    buildStart(this: unknown): Promise<void>;
    transform: { handler(this: unknown, code: string, id: string): Promise<{ code: string } | null> };
  };
  type Positioned = Error & { loc: { file: string; line: number; column: number } };
  const build = async (source: string): Promise<string> => {
    const plugin = aktionPlugin({ config: false, typescript: false }) as unknown as Hooks;
    const ctx = {
      addWatchFile: () => undefined,
      warn: () => undefined,
      error: (e: { message: string }): never => {
        throw Object.assign(new Error(e.message), e);
      },
    };
    plugin.configResolved({ command: "build", root: dir });
    await plugin.buildStart.call(ctx);
    return (await plugin.transform.handler.call(ctx, source, entry))!.code;
  };
  const failure = async (source: string): Promise<Positioned> => {
    try {
      await build(source);
    } catch (e) {
      return e as Positioned;
    }
    throw new Error("expected the build to fail");
  };
  const evaluate = (code: string, url: string): { program: unknown; source: string } => {
    const body = code
      .replace(/import \{ defineCompiledProgram \} from "[^"]*";/, "")
      .replace(/import __aktionAssetUrl0 from [^\n]*;\n/, "const __aktionAssetUrl0 = __url;\n")
      .replace("export default", "return");
    return new Function("defineCompiledProgram", "__url", body)((x: unknown) => x, url) as { program: unknown; source: string };
  };

  const token = (code: string) => /__AKTION_ASSET_URL_([0-9a-f]+)_0__/.exec(code)?.[1];

  it("emits byte-identical code for the same input, even from a fresh plugin instance", async () => {
    const source = `${HERO}$app(Image(hero, "Hero"))`;
    const first = await build(source);
    expect(await build(source)).toBe(first);
    expect(token(first)).toMatch(/^[0-9a-f]{24}$/);
  });

  it("derives a different placeholder when the entry source differs", async () => {
    const a = token(await build(`${HERO}$app(Image(hero, "Hero"))`));
    const b = token(await build(`${HERO}$app(Image(hero, "Banner"))`));
    expect(a).not.toBe(b);
  });

  it("changes the output when a linked module's text changes, and restores it when it is put back", async () => {
    const source = `${HERO}import { label } from "./det/dep.aktion"\n$app(Col([Image(hero, "Hero"), Text(label)]))`;
    file("det/dep.aktion", 'export const label = "one"\n');
    const before = await build(source);
    file("det/dep.aktion", 'export const label = "two"\n');
    const changed = await build(source);
    expect(changed).not.toBe(before);
    expect(token(changed)).not.toBe(token(before));
    file("det/dep.aktion", 'export const label = "one"\n');
    expect(await build(source)).toBe(before);
  });

  it.each([
    ["the old fixed placeholder", "__AKTION_ASSET_URL_0__"],
    ["the bare prefix", "__AKTION_ASSET_URL_"],
  ])("refuses a source that already contains %s, with its position", async (_name, text) => {
    const source = `${HERO}$app(Col([Image(hero, "Hero"), Text("${text}")]))`;
    const error = await failure(source);
    expect(error.message).toMatch(/reserves.*asset URLs/);
    expect(error.loc).toEqual({ file: entry, line: 2, column: source.split("\n")[1]!.indexOf("__AKTION") + 1 });
  });

  it("refuses the prefix inside a linked module, naming that file", async () => {
    const dep = file("clash/dep.aktion", 'export const sneaky = "__AKTION_ASSET_URL_0__"\n');
    const error = await failure(`${HERO}import { sneaky } from "./clash/dep.aktion"\n$app(Col([Image(hero, "Hero"), Text(sneaky)]))`);
    expect(error.loc).toMatchObject({ file: dep, line: 1 });
  });

  it("refuses the prefix inside a text asset", async () => {
    const note = file("clash/note.txt", "see __AKTION_ASSET_URL_0__");
    const error = await failure(`${HERO}import note from "./clash/note.txt" with { type: "text" }\n$app(Col([Image(hero, "Hero"), Text(note)]))`);
    expect(error.message).toMatch(/reserves/);
    expect(error.loc.file).toBe(note);
  });

  it("inserts a hostile URL as data, in the tree and in the printed source", async () => {
    const url = '/a"b\\c$&$1$`$\'</script>\u2028\n__AKTION_ASSET_URL_0__.png';
    const compiled = evaluate(await build(`${HERO}$app(Image(hero, "Hero"))`), url);
    const escaped = JSON.stringify(url).slice(1, -1);
    expect(JSON.stringify(compiled.program)).toContain(escaped);
    expect(compiled.source).toContain(escaped);
    expect(compiled.source).not.toMatch(/__AKTION_ASSET_URL_[0-9a-f]{24}_/);
  });

  it("escapes a hostile asset path in the generated import", async () => {
    file("pics/we'ird<b>.png", "x");
    const code = await build(`import odd from "./pics/we'ird<b>.png" with { type: "url" }\n$app(Image(odd, "Odd"))`);
    const line = code.split("\n").find((l) => l.startsWith("import __aktionAssetUrl0"))!;
    expect(line).not.toMatch(/[<>&]/);
    expect(line).toContain("\\u003c");
  });
});

describe("module languages and tooling", () => {
  it("links an asset import from .aktion.js and .aktion.ts modules", () => {
    file("lang/js.aktion.js", 'import icon from "../icons/dot.svg" with { type: "text" }\nexport const fromJs = icon\n');
    file("lang/ts.aktion.ts", 'import icon from "../icons/dot.svg" with { type: "text" }\nexport const fromTs: string = icon\n');
    const result = linkProgram(
      'import { fromJs } from "./lang/js.aktion.js"\nimport { fromTs } from "./lang/ts.aktion.ts"\n$app(Text(fromJs + fromTs))',
      entry,
      createNodeResolver({ root: dir }),
      { frontends: { ...defaultFrontends, typescript: createTypeScriptFrontend() } },
    );
    expect(result.diagnostics).toEqual([]);
    expect(result.program.statements.filter((s) => s.kind === "Assignment" && s.expression.kind === "Literal" && s.expression.value === SVG)).toHaveLength(1);
  });

  it("raises no diagnostics or lint warnings in the language service", () => {
    const source = 'import icon from "./i.svg" with { type: "text" }\nimport hero from "./h.png" with { type: "url" }\n$app(Col([Svg(icon), Image(hero, "x")]))\n';
    expect(getDiagnostics(source, defaultLibrary)).toEqual([]);
  });
});

describe("editor navigation", () => {
  const source = 'import icon from "./i.svg" with { type: "text" }\n$app(Svg(icon))\n';
  it("opens the asset file from its specifier and from a use of its binding", () => {
    expect(getDefinitionTarget(source, { line: 1, column: 25 })).toEqual({ kind: "module", moduleSource: "./i.svg" });
    expect(getDefinitionTarget(source, { line: 2, column: 11 })).toMatchObject({ kind: "import-binding", moduleSource: "./i.svg" });
  });

  it("finds no declaration inside the asset, instead of failing", () => {
    expect(findDeclaration("<svg/>", "default", false)).toBeNull();
  });
});

describe("declarations", () => {
  it("types an exported asset constant as a string", () => {
    const { text, errors: parseErrors } = aktionDeclarationText('import logo from "../icons/dot.svg" with { type: "text" }\nexport const Logo = logo\n');
    expect(parseErrors).toEqual([]);
    expect(text).toMatch(/Logo/);
    expect(text).toMatch(/Logo: string|Logo\b.*string/);
  });
});

describe("extension tables", () => {
  it("tells the allow-lists apart", () => {
    expect(assetExtension("/x/Hero.PNG?v=2")).toBe(".png");
    expect(assetExtension("/x.dir/noext")).toBe("");
    expect(isAssetOfType("a.svg", "text")).toBe(true);
    expect(isAssetOfType("a.svg", "url")).toBe(true);
    expect(isAssetOfType("a.png", "text")).toBe(false);
  });
});
