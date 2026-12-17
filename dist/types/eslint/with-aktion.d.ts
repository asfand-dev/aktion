import { Linter } from 'eslint';
/**
 * The `.aktion` twin of a JavaScript / TypeScript source glob, or `null` when
 * the glob does not select source files by extension.
 *
 * Only the extension segment changes, so a block scoped to a directory
 * (`tests/**\/*.ts`) stays scoped to it (`tests/**\/*.aktion`) instead of
 * spreading to every Aktion file. A glob that names files rather than an
 * extension (`**\/*.config.js`, `src/main.ts`) has no twin.
 */
export declare function aktionTwinOfSourceGlob(glob: string): string | null;
/**
 * Add the `.aktion` twin of every source glob of `block.files`.
 *
 * A block that selects no source files by extension, has no `files` (it
 * already applies to everything a `files` block selects) or already lists the
 * twin is returned unchanged, as the same object. Nested arrays inside `files`
 * (an AND of globs) are left alone.
 */
export declare function extendSourceBlock(block: Linter.Config): Linter.Config;
/**
 * The parser `typescript-eslint` registers, from the first block of `config`
 * that sets it, or `undefined` when the config uses none.
 */
export declare function findTypeScriptParser(config: ReadonlyArray<Linter.Config>): Linter.Parser | undefined;
/** Whether `parser` is the `typescript-eslint` parser. */
export declare function isTypeScriptParser(parser: Linter.Parser | undefined): boolean;
/**
 * `"off"` for every rule of every plugin registered in `config` that
 * declares `meta.docs.requiresTypeChecking`.
 *
 * `.aktion` files are linted without type information (their virtual types
 * live in no tsconfig), and a type-aware rule throws without it. The set is
 * read from the plugins the config itself registers, so it follows the
 * consumer's `typescript-eslint` version and needs no list of rule names here.
 */
export declare function typeAwareRulesOff(config: ReadonlyArray<Linter.Config>): Linter.RulesRecord;
/** Whether some block of `config` registers a plugin under `namespace`. */
export declare function registersPlugin(config: ReadonlyArray<Linter.Config>, namespace: string): boolean;
/**
 * Names a CommonJS / Node host defines and a browser does not. A config that
 * enables the Node environment (XO does, for every file) would otherwise let
 * `process.env` or `require(...)` pass `no-undef` in a program that has
 * neither at runtime.
 */
export declare const NODE_ONLY_GLOBALS: readonly string[];
/**
 * Rules that reorder a file's imports. Import order is link order: the
 * linker merges a module after the modules it imports, taking `import`
 * statements in the order they are written, so a sorter (or its autofix)
 * changes the order the modules' top-level statements run in (README
 * "Link order is import order", `docs/modules.html#link-order`). Switched off
 * for `.aktion` files; if you want a sorter, run it with `--fix` disabled and
 * review every move. `"off"` is inert where the plugin is not installed.
 */
export declare const aktionLinkOrderRules: Linter.RulesRecord;
/**
 * The checks `typescript-eslint`'s `eslint-recommended` config switches off for
 * `.ts` files because the TypeScript compiler makes them. An `.aktion` file
 * is parsed by the same parser but never compiled by `tsc`, so nothing else
 * reports an undefined name (`no-undef`, the reason `aktionGlobals` exists), a
 * write to a `const` or a duplicate key; `withAktion` switches them back on
 * when the config parses `.aktion` with the `typescript-eslint` parser. A config
 * on ESLint's own parser has them on already.
 */
export declare const aktionCompilerCheckRules: Linter.RulesRecord;
