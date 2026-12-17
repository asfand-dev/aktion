import type { Linter } from "eslint";

/** The file extensions an ESLint config keys its JavaScript / TypeScript rule blocks by. */
const SOURCE_EXTENSIONS: ReadonlySet<string> = new Set(["js", "jsx", "mjs", "cjs", "ts", "tsx", "mts", "cts"]);

/** The extension group of a glob's last segment: `*.ts` gives `ts`, `*.{js,ts}` gives `js,ts`. */
const EXTENSION_SEGMENT = /^\*\.(?:(\w+)|\{([\w,]+)\})$/;

/**
 * The `.aktion` twin of a JavaScript / TypeScript source glob, or `null` when
 * the glob does not select source files by extension.
 *
 * Only the extension segment changes, so a block scoped to a directory
 * (`tests/**\/*.ts`) stays scoped to it (`tests/**\/*.aktion`) instead of
 * spreading to every Aktion file. A glob that names files rather than an
 * extension (`**\/*.config.js`, `src/main.ts`) has no twin.
 */
export function aktionTwinOfSourceGlob(glob: string): string | null {
  const slash = glob.lastIndexOf("/");
  const match = EXTENSION_SEGMENT.exec(glob.slice(slash + 1));
  if (!match) return null;
  const extensions = (match[1] ?? match[2] ?? "").split(",");
  return extensions.some((extension) => SOURCE_EXTENSIONS.has(extension)) ? `${glob.slice(0, slash + 1)}*.aktion` : null;
}

/**
 * Add the `.aktion` twin of every source glob of `block.files`.
 *
 * A block that selects no source files by extension, has no `files` (it
 * already applies to everything a `files` block selects) or already lists the
 * twin is returned unchanged, as the same object. Nested arrays inside `files`
 * (an AND of globs) are left alone.
 */
export function extendSourceBlock(block: Linter.Config): Linter.Config {
  const files = block.files;
  if (!files) return block;
  const extra: string[] = [];
  for (const glob of files) {
    if (typeof glob !== "string") continue;
    const twin = aktionTwinOfSourceGlob(glob);
    if (twin && !files.includes(twin) && !extra.includes(twin)) extra.push(twin);
  }
  return extra.length > 0 ? { ...block, files: [...files, ...extra] } : block;
}

/**
 * The parser `typescript-eslint` registers, from the first block of `config`
 * that sets it, or `undefined` when the config uses none.
 */
export function findTypeScriptParser(config: ReadonlyArray<Linter.Config>): Linter.Parser | undefined {
  for (const block of config) {
    const parser = block.languageOptions?.parser as Linter.Parser | undefined;
    if (isTypeScriptParser(parser)) return parser;
  }
  return undefined;
}

/** Whether `parser` is the `typescript-eslint` parser. */
export function isTypeScriptParser(parser: Linter.Parser | undefined): boolean {
  return typeof parser === "object" && (parser as { meta?: { name?: string } }).meta?.name === "typescript-eslint/parser";
}

/**
 * `"off"` for every rule of every plugin registered in `config` that
 * declares `meta.docs.requiresTypeChecking`.
 *
 * `.aktion` files are linted without type information (their virtual types
 * live in no tsconfig), and a type-aware rule throws without it. The set is
 * read from the plugins the config itself registers, so it follows the
 * consumer's `typescript-eslint` version and needs no list of rule names here.
 */
export function typeAwareRulesOff(config: ReadonlyArray<Linter.Config>): Linter.RulesRecord {
  const off: Linter.RulesRecord = {};
  for (const block of config) {
    for (const [namespace, plugin] of Object.entries(block.plugins ?? {})) {
      for (const [name, rule] of Object.entries(plugin.rules ?? {})) {
        const docs = typeof rule === "function" ? undefined : rule.meta?.docs;
        if ((docs as { requiresTypeChecking?: boolean } | undefined)?.requiresTypeChecking === true) off[`${namespace}/${name}`] = "off";
      }
    }
  }
  return off;
}

/** Whether some block of `config` registers a plugin under `namespace`. */
export function registersPlugin(config: ReadonlyArray<Linter.Config>, namespace: string): boolean {
  return config.some((block) => block.plugins !== undefined && namespace in block.plugins);
}

/**
 * Names a CommonJS / Node host defines and a browser does not. A config that
 * enables the Node environment (XO does, for every file) would otherwise let
 * `process.env` or `require(...)` pass `no-undef` in a program that has
 * neither at runtime.
 */
export const NODE_ONLY_GLOBALS: readonly string[] = [
  "__dirname",
  "__filename",
  "Buffer",
  "clearImmediate",
  "exports",
  "global",
  "module",
  "process",
  "require",
  "setImmediate",
];

/**
 * Rules that reorder a file's imports. Import order is link order: the
 * linker merges a module after the modules it imports, taking `import`
 * statements in the order they are written, so a sorter (or its autofix)
 * changes the order the modules' top-level statements run in (README
 * "Link order is import order", `docs/modules.html#link-order`). Switched off
 * for `.aktion` files; if you want a sorter, run it with `--fix` disabled and
 * review every move. `"off"` is inert where the plugin is not installed.
 */
export const aktionLinkOrderRules: Linter.RulesRecord = {
  "import-x/order": "off",
  "import/order": "off",
};

/**
 * The checks `typescript-eslint`'s `eslint-recommended` config switches off for
 * `.ts` files because the TypeScript compiler makes them. An `.aktion` file
 * is parsed by the same parser but never compiled by `tsc`, so nothing else
 * reports an undefined name (`no-undef`, the reason `aktionGlobals` exists), a
 * write to a `const` or a duplicate key; `withAktion` switches them back on
 * when the config parses `.aktion` with the `typescript-eslint` parser. A config
 * on ESLint's own parser has them on already.
 */
export const aktionCompilerCheckRules: Linter.RulesRecord = {
  "getter-return": "error",
  "no-const-assign": "error",
  "no-dupe-args": "error",
  "no-dupe-keys": "error",
  "no-func-assign": "error",
  "no-obj-calls": "error",
  "no-setter-return": "error",
  "no-undef": "error",
  "no-unreachable": "error",
  "no-unsafe-negation": "error",
};
