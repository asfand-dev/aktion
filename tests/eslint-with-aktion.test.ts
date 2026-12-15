/**
 * `withAktion(config)` from `aktion-runtime/eslint`: make an existing flat
 * config lint `.aktion` files.
 *
 * The configs it exists for (XO's) key every rule block by file extension, so a
 * static `files: ["**\/*.aktion"]` block applies none of their rules. The
 * fixtures here are shaped like that: extension-keyed JS and TS blocks, a
 * type-aware rule that throws without type information, a rule that reorders
 * imports. A second family runs the repo's own `.aktion` corpus through a plain
 * `eslint:recommended` config (no plugin, no parser) to prove the helper needs
 * nothing from the config it wraps.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { Linter, type ESLint, type Rule } from "eslint";
import { builtinRules } from "eslint/use-at-your-own-risk";
import tsParser from "@typescript-eslint/parser";
import { describe, expect, it } from "vitest";
import {
  aktionCompilerCheckRules,
  aktionGlobals,
  aktionLinkOrderRules,
  aktionTwinOfSourceGlob,
  findBareExportInsertions,
  withAktion,
} from "../src/eslint-api.js";
import { extendSourceBlock } from "../src/eslint/with-aktion.js";

const root = join(__dirname, "..");
const linter = new Linter({ cwd: root });

type Config = Linter.Config;

function messages(code: string, config: Config[], filename = "src/app.aktion"): Linter.LintMessage[] {
  return linter.verify(code, config, filename);
}
const ids = (found: Linter.LintMessage[]): string[] => found.map((message) => message.ruleId ?? (message.fatal ? "PARSE-ERROR" : "?"));

/** `eslint:recommended`, as a config block with no `files`. */
const recommended: Config = {
  rules: Object.fromEntries(
    [...builtinRules].filter(([, rule]) => rule.meta?.docs?.recommended === true).map(([name]) => [name, "error" as const]),
  ),
};

/** A rule that needs type information and says so, as typescript-eslint's do. */
const needsTypes: Rule.RuleModule = {
  meta: { type: "problem", schema: [], docs: { requiresTypeChecking: true } as Rule.RuleMetaData["docs"] },
  create(context) {
    const services = (context.sourceCode as { parserServices?: { hasFullTypeInformation?: boolean } }).parserServices;
    if (!services?.hasFullTypeInformation) throw new Error("You have used a rule which requires type information");
    return {};
  },
};

/** A rule that needs type information and does NOT say so (eslint-react's `no-leaked-conditional-rendering`). */
const needsTypesUndeclared: Rule.RuleModule = { ...needsTypes, meta: { type: "problem", schema: [] } };

/** An import sorter: reports every import after the first, like `import-x/order` on a file it wants reordered. */
const orderRule: Rule.RuleModule = {
  meta: { type: "suggestion", schema: [] },
  create: (context) => ({
    ImportDeclaration(node) {
      if (node.range && node.range[0] > 0) context.report({ node, message: "import out of order" });
    },
  }),
};

/** Names the one type-aware rule that does not declare itself, as the docs tell a consumer to. */
const UNDECLARED_OFF: Config["rules"] = { "typed/needs-types-undeclared": "off" };

const plugins = {
  typed: { rules: { "needs-types": needsTypes, "needs-types-undeclared": needsTypesUndeclared } },
  "import-x": { rules: { order: orderRule } },
} as unknown as Record<string, ESLint.Plugin>;

/** XO's shape: rules per extension group, a TS block with the parser, `no-undef` off for TS, Node globals everywhere. */
function xoShaped(): Config[] {
  return [
    { name: "xo/js", files: ["**/*.{js,jsx,mjs,cjs}"], rules: { "no-var": "error", eqeqeq: "error" } },
    {
      name: "xo/ts",
      files: ["**/*.{ts,tsx,mts,cts}"],
      plugins,
      languageOptions: { parser: tsParser, parserOptions: { projectService: true } },
      rules: { "no-undef": "off", "no-const-assign": "off", "typed/needs-types": "error", "typed/needs-types-undeclared": "error", "no-var": "error" },
    },
    {
      name: "xo/all",
      files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
      plugins,
      languageOptions: { globals: { process: "readonly", require: "readonly", window: "readonly" } },
      rules: { "import-x/order": "error", "no-unused-vars": "error" },
    },
    { name: "xo/tests", files: ["tests/**/*.ts"], rules: { "no-console": "error" } },
    { name: "xo/config-files", files: ["**/*.config.js"], rules: { "no-process-exit": "error" } },
    { name: "xo/ignores", ignores: ["dist/**"] },
  ];
}

describe("aktionTwinOfSourceGlob", () => {
  it.each([
    ["**/*.{js,jsx,mjs,cjs}", "**/*.aktion"],
    ["**/*.{ts,tsx,mts,cts}", "**/*.aktion"],
    ["**/*.{js,ts}", "**/*.aktion"],
    ["**/*.{js,json}", "**/*.aktion"],
    ["**/*.ts", "**/*.aktion"],
    ["*.js", "*.aktion"],
    ["tests/**/*.ts", "tests/**/*.aktion"],
    ["src/*.cjs", "src/*.aktion"],
  ])("%s has the twin %s", (glob, twin) => {
    expect(aktionTwinOfSourceGlob(glob)).toBe(twin);
  });

  it.each(["**/*.config.js", "**/*.test.ts", "src/main.ts", "**/*.{json,md}", "**/*.md", "**/*.css", "**/*.aktion", "**", "src/**"])(
    "%s selects no source files by extension, so it has none",
    (glob) => {
      expect(aktionTwinOfSourceGlob(glob)).toBeNull();
    },
  );
});

describe("extendSourceBlock", () => {
  it("returns a block it has nothing to add to as the same object", () => {
    for (const block of [{ rules: {} }, { ignores: ["dist/**"] }, { files: ["**/*.md"] }, { files: ["**/*.config.js"] }, { files: ["**/*.aktion", "**/*.ts"] }] as Config[]) {
      expect(extendSourceBlock(block)).toBe(block);
    }
  });

  it("adds each twin once, keeps the originals and leaves nested AND-lists alone", () => {
    const block: Config = { files: ["**/*.js", "**/*.{ts,tsx}", ["src/**", "**/*.mjs"]], rules: { eqeqeq: "error" } };
    const extended = extendSourceBlock(block);
    expect(extended.files).toEqual(["**/*.js", "**/*.{ts,tsx}", ["src/**", "**/*.mjs"], "**/*.aktion"]);
    expect(extended.rules).toBe(block.rules);
    expect(block.files).toHaveLength(3);
  });
});

describe("withAktion on an extension-keyed (XO-shaped) config", () => {
  const code = ["var old = 1", "import { x } from './x.aktion'", "export const y = old == x"].join("\n");

  it("is needed: without it, no rule of the config reaches a .aktion file", () => {
    // `Linter` reports no matching block as a single non-fatal message and runs no rule.
    const found = messages(code, xoShaped());
    expect(found.filter((message) => message.ruleId)).toEqual([]);
    expect(found.some((message) => /no matching configuration/i.test(message.message))).toBe(true);
  });

  it("applies the JS and the TS blocks' rules to .aktion, and not the unrelated ones", () => {
    const found = ids(messages(code, withAktion(xoShaped(), { parser: tsParser, rules: UNDECLARED_OFF })));
    expect(found).toContain("no-var");
    expect(found).toContain("eqeqeq");
    expect(found).not.toContain("no-process-exit");
    expect(found).not.toContain("no-console");
  });

  it("keeps a directory-scoped block scoped to that directory", () => {
    const config = withAktion(xoShaped(), { parser: tsParser, rules: UNDECLARED_OFF });
    const withConsole = 'console.log("x")';
    expect(ids(messages(withConsole, config, "tests/probe.aktion"))).toContain("no-console");
    expect(ids(messages(withConsole, config, "src/probe.aktion"))).not.toContain("no-console");
  });

  it("switches type-aware rules off, whether they declare it or are named in options.rules", () => {
    const declared = messages("export const a = 1", withAktion(xoShaped(), { parser: tsParser, rules: UNDECLARED_OFF }));
    expect(declared.filter((message) => message.fatal)).toEqual([]);
    expect(declared.map((message) => message.message).join("\n")).not.toContain("requires type information");
    // The rule that does not declare it is not guessed: it throws until the consumer names it.
    expect(() => messages("export const a = 1", withAktion(xoShaped(), { parser: tsParser }))).toThrow(/requires type information/);
  });

  it("does not touch the TS files' own settings, only the files they select", () => {
    const input = xoShaped();
    const output = withAktion(input, { parser: tsParser });
    const [, inputTs] = input;
    const outputTs = output.find((block) => block.name === "xo/ts")!;
    expect(outputTs.rules).toBe(inputTs!.rules);
    expect(outputTs.languageOptions).toBe(inputTs!.languageOptions);
    expect(outputTs.files).toEqual([...inputTs!.files!, "**/*.aktion"]);
  });

  it("uses the typescript-eslint parser the config already has, without type information", () => {
    const config = withAktion(xoShaped());
    const aktionBlock = config.find((block) => block.name === "aktion/with-aktion/aktion")!;
    expect(aktionBlock.languageOptions?.parser).toBe(tsParser);
    expect(aktionBlock.languageOptions?.parserOptions).toEqual({ project: false, projectService: false });
    expect(aktionBlock.files).toEqual(["**/*.aktion"]);
  });

  it("switches back on the checks typescript-eslint leaves to the compiler, so `no-undef` sees an undefined name", () => {
    const config = withAktion(xoShaped(), { parser: tsParser, rules: UNDECLARED_OFF });
    const found = messages("export const count = missing + 1", config);
    expect(found.map((message) => `${message.ruleId}: ${message.message}`)).toContain("no-undef: 'missing' is not defined.");
    // …and `const x = 1; x = 2` is no longer invisible.
    expect(ids(messages("const x = 1\nx = 2", config))).toContain("no-const-assign");
    // The same code through the XO-shaped config's own TS block reports neither: that is the gap.
    expect(ids(linter.verify("export const count = missing + 1", xoShaped(), "src/app.ts"))).not.toContain("no-undef");
  });

  it("knows every name the runtime injects, so `no-undef` stays quiet for them", () => {
    const config = withAktion(xoShaped(), { parser: tsParser, rules: UNDECLARED_OFF });
    const source = Object.keys(aktionGlobals).map((name) => `void ${name}`).join("\n");
    expect(messages(source, config).filter((message) => message.ruleId === "no-undef")).toEqual([]);
  });

  it("declares Node-only names off, so a browser program cannot reach `process`", () => {
    const config = withAktion(xoShaped(), { parser: tsParser, globals: { window: "readonly" }, rules: UNDECLARED_OFF });
    const found = messages("void window\nvoid process\nvoid require", config).filter((message) => message.ruleId === "no-undef");
    expect(found.map((message) => message.message)).toEqual(["'process' is not defined.", "'require' is not defined."]);
  });

  it("turns import-sorting off: import order is link order", () => {
    const config = withAktion(xoShaped(), { parser: tsParser, rules: UNDECLARED_OFF });
    const twoImports = "import { a } from './a.aktion'\nimport { b } from './b.aktion'\nexport const c = [a, b]";
    expect(ids(messages(twoImports, config))).not.toContain("import-x/order");
    // The sorter is live for the config's own files, so the absence above is the helper's doing.
    expect(ids(linter.verify("import { a } from './a.js'\nimport { b } from './b.js'\nvoid [a, b]", config.filter((b) => b.name !== "xo/ts"), "src/probe.js"))).toContain("import-x/order");
    expect(aktionLinkOrderRules).toEqual({ "import-x/order": "off", "import/order": "off" });
  });

  it("does not change the config it is given", () => {
    const config = xoShaped();
    const before = JSON.stringify(config, (key, value: unknown) => (key === "plugins" || key === "parser" ? undefined : value));
    const frozen = config.map((block) => Object.freeze({ ...block, files: block.files && Object.freeze([...block.files]) })) as Config[];
    expect(() => withAktion(frozen, { parser: tsParser })).not.toThrow();
    expect(JSON.stringify(config, (key, value: unknown) => (key === "plugins" || key === "parser" ? undefined : value))).toBe(before);
  });

  it("is idempotent about the files it adds", () => {
    const once = withAktion(xoShaped(), { parser: tsParser });
    const twice = withAktion(once, { parser: tsParser });
    for (const block of twice.slice(0, xoShaped().length)) {
      const files = (block.files ?? []).filter((glob): glob is string => typeof glob === "string");
      expect(files.filter((glob) => glob === "**/*.aktion").length).toBeLessThanOrEqual(1);
    }
  });
});

describe("withAktion on the .aktion.ts / .aktion.js overrides", () => {
  const modulesBlock = (config: Config[]): Config => config.find((block) => block.name === "aktion/typescript/rules")!;

  it("appends them after the Aktion block, for exactly those two extensions", () => {
    const config = withAktion([recommended]);
    expect(modulesBlock(config).files).toEqual(["**/*.aktion.ts", "**/*.aktion.js"]);
    expect(config.indexOf(modulesBlock(config))).toBeGreaterThan(config.findIndex((block) => block.name === "aktion/with-aktion/aktion"));
    expect(modulesBlock(config).rules).toMatchObject({ "aktion/props-literal": "error", "aktion/router-literal": "error" });
  });

  it("leaves them out on request", () => {
    expect(modulesBlock(withAktion([recommended], { modules: false }))).toBeUndefined();
  });

  it("turns `unicorn/switch-case-braces` off when the config has no unicorn plugin, and keeps `avoid` when it has", () => {
    expect(modulesBlock(withAktion([recommended])).rules?.["unicorn/switch-case-braces"]).toBe("off");
    const withUnicorn: Config = { plugins: { unicorn: { rules: {} } } };
    expect(modulesBlock(withAktion([recommended, withUnicorn])).rules?.["unicorn/switch-case-braces"]).toEqual(["error", "avoid"]);
  });

  it("lints a .aktion.js module with the config's own JS rules", () => {
    const config = withAktion(xoShaped(), { parser: tsParser, rules: UNDECLARED_OFF });
    expect(ids(messages("var a = 1\nexport default a", config, "src/store.aktion.js"))).toContain("no-var");
  });
});

describe("withAktion on a plain eslint:recommended config", () => {
  const config = withAktion([recommended], { globals: { window: "readonly" } });

  it("needs no plugin, no parser and no processor: the `off` entries of absent plugins are inert", () => {
    expect(messages('export const t = Text("hi")', config)).toEqual([]);
    const aktionBlock = config.find((block) => block.name === "aktion/with-aktion/aktion")!;
    expect(aktionBlock.languageOptions).not.toHaveProperty("parser");
    expect(aktionBlock.languageOptions).not.toHaveProperty("parserOptions");
    expect(aktionBlock.rules).not.toHaveProperty("no-undef");
  });

  it("names exactly the context-only and injected bindings the catalogue was reported to lack", () => {
    for (const name of ["route", "params", "outlet", "children", "slots", "cleanup", "setTimeout", "setInterval", "clearTimeout", "clearInterval"]) {
      expect(aktionGlobals[name], name).toBe("readonly");
    }
    const program = ["route", "params", "outlet", "children", "slots", "cleanup"].map((name) => `void ${name}`).join("\n");
    expect(messages(program, config).filter((message) => message.ruleId === "no-undef")).toEqual([]);
    expect(ids(messages("void notInjected", config))).toEqual(["no-undef"]);
  });

  it("silences the idioms Aktion programs are made of", () => {
    const program = [
      "export let $count = 0",
      "export function bump() {",
      "  $count = $count + 1",
      "}",
      "$effect(() => { route.params?.id }, [$count])",
      'export const view = Column([Row([Button("go", { onClick: bump })])])',
    ].join("\n");
    expect(messages(program, config)).toEqual([]);
  });

  it("still reports what recommended reports", () => {
    expect(ids(messages("export const a = 1\nexport const a = 2", config))).toContain("PARSE-ERROR");
    expect(ids(messages("export function f() {\n  return 1\n  return 2\n}", config))).toContain("no-unreachable");
  });
});

describe("withAktion over this repo's own .aktion programs, with no processor", () => {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir)) {
      if (["node_modules", "dist", ".git", "fixtures"].includes(entry)) continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (entry.endsWith(".aktion")) files.push(full);
    }
  };
  walk(join(root, "docs"));
  walk(join(root, "create-aktion", "template"));
  const config = withAktion([recommended], { globals: { window: "readonly", document: "readonly", crypto: "readonly", URL: "readonly", getComputedStyle: "readonly" } });

  it("covers the corpus", () => {
    expect(files.length).toBeGreaterThan(150);
  });

  it("never reports an injected name as undefined, and a parse error only in a file that needs the processor", () => {
    const unknownInjected: string[] = [];
    const parseErrorsWithoutBareExport: string[] = [];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      for (const message of messages(source, config, relative(root, file))) {
        if (message.fatal && findBareExportInsertions(source).length === 0) parseErrorsWithoutBareExport.push(relative(root, file));
        const name = message.ruleId === "no-undef" ? /'(.+)' is not defined/.exec(message.message)?.[1] : undefined;
        if (name !== undefined && name in aktionGlobals) unknownInjected.push(`${relative(root, file)}: ${name}`);
      }
    }
    expect(unknownInjected).toEqual([]);
    expect(parseErrorsWithoutBareExport).toEqual([]);
  });

  it("finds a good share of the corpus entirely clean (the rest keeps bindings without a keyword)", () => {
    const clean = files.filter((file) => messages(readFileSync(file, "utf8"), config, relative(root, file)).length === 0);
    expect(clean.length).toBeGreaterThan(10);
  });
});

describe("aktionCompilerCheckRules", () => {
  it("is exactly the set typescript-eslint's eslint-recommended switches off and `aktionGlobals` needs", () => {
    expect(Object.keys(aktionCompilerCheckRules).sort()).toEqual([
      "getter-return",
      "no-const-assign",
      "no-dupe-args",
      "no-dupe-keys",
      "no-func-assign",
      "no-obj-calls",
      "no-setter-return",
      "no-undef",
      "no-unreachable",
      "no-unsafe-negation",
    ]);
    for (const [name] of Object.entries(aktionCompilerCheckRules)) expect(builtinRules.has(name), name).toBe(true);
  });
});
