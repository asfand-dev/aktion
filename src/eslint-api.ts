/**
 * `aktion-runtime/eslint` — lint (and `--fix`) `.aktion` DSL files with a
 * real JS/TS-backed ESLint, using the consumer's OWN parser and rule set —
 * not a bespoke reimplementation of any rule.
 *
 * Like `aktion-runtime/language`, this is a self-contained, DOM-free Node
 * entry: it pulls in none of the `<aktion-app>` custom element and can be
 * imported from a plain `eslint.config.js` running under plain Node with no
 * bundler in front of it.
 *
 * ## Why this works
 *
 * A `.aktion` file can be written to parse as JS/TS. The one construct this
 * processor rewrites is a bare top-level `export IDENTIFIER = …` (or
 * `export $identifier = …`) with no declaration keyword, a syntax error in
 * JS/TS — see `eslint/scan.ts`'s header for the full grammar cross-check against
 * `src/parser/parser.ts`; anything else a JS parser rejects is reported by the
 * consumer's own parser. `preprocess` rewrites every such occurrence into `export const IDENTIFIER =
 * …` (genuinely valid JS/TS) and hands the result to the parser the CONSUMER
 * configures for the processor's virtual `.ts` block; `postprocess` remaps
 * every reported position — and any autofix — back to the original file's
 * coordinates (`eslint/remap.ts`, unit-tested in complete isolation from
 * ESLint itself).
 *
 * This package does NOT depend on `eslint`, a TS/JS parser, or any ESLint
 * plugin as a hard dependency — bring your own installation. `eslint` is a
 * peer dependency (see `package.json`), and the parser/rule set for the
 * processor's virtual block is entirely the consumer's choice.
 *
 * ## Consuming it (flat config)
 *
 * ```js
 * import aktionEslint from "aktion-runtime/eslint";
 * import tsParser from "@typescript-eslint/parser";
 *
 * export default [
 *   // The two portable blocks this package documents — processor wiring,
 *   // plus the names the runtime injects (`aktionGlobals`, so `no-undef` knows
 *   // `Container`, `$state`, `route`, …) and the ten DSL-general rule
 *   // overrides (see `aktionRecommendedRules` for the full citations).
 *   ...aktionEslint.configs.recommended,
 *   {
 *     // Matches the SAME virtual per-block path the processor produces
 *     // (`<file>.aktion/0_eslint-aktion.ts`) — bring your own parser here.
 *     // `aktion-runtime` does not hard-depend on any JS/TS parser, so this
 *     // block cannot be pre-built into `configs.recommended` itself.
 *     files: ["**\/*.aktion/*.ts"],
 *     languageOptions: {
 *       parser: tsParser,
 *       ecmaVersion: 2022,
 *       sourceType: "module",
 *       // REQUIRED: the virtual path doesn't exist on disk and isn't named
 *       // in any tsconfig `include`, so a type-aware parser's project
 *       // service fails outright if this isn't disabled.
 *       parserOptions: { project: false, projectService: false },
 *     },
 *   },
 * ];
 * ```
 *
 * Prefer to assemble the pieces yourself instead of spreading
 * `configs.recommended`? Every piece is exported individually too:
 * `aktionProcessor` (the `Linter.Processor` object), `aktionRecommendedRules`
 * (the plain rules record), `aktionGlobals` (every name the runtime injects, for
 * `languageOptions.globals` — so `no-undef` knows `Container`, `$state`,
 * `route`, … without a hand-kept list), plus the pure `scan`/`remap`
 * primitives for anyone building their own tooling on top of the same
 * position-remap machinery.
 *
 * ## Extending a config you already have: `withAktion`
 *
 * A config that keys its rule blocks by file extension (XO) applies nothing to
 * a static `**\/*.aktion` block, so the shareable piece is a function:
 * `withAktion(config, options?)` adds `.aktion` to the JS/TS blocks of `config`
 * and appends one Aktion block (parser, `aktionGlobals`, the recommended
 * turn-offs, no import sorting). It lints files as written, without the
 * processor; see its own documentation below.
 *
 * ## `.aktion.ts` / `.aktion.js` modules
 *
 * Modules authored in TypeScript or JavaScript need no processor: they are
 * real `.ts`/`.js` files, so the parser and (type-aware) rules a consumer
 * already applies to that extension lint them as they are. What they need is
 * a different set of overrides — Aktion still parses and evaluates the
 * erased code with its own grammar and semantics (see
 * `aktionTypeScriptRules`) — plus two rules of this package for objects
 * Aktion reads by syntax where TypeScript sees only their type:
 * `aktion/props-literal` (type-aware), for a props bag TypeScript accepts but
 * Aktion never reads, and `aktion/router-literal`, for a `$router` table.
 * `aktionTypeScriptConfig` (also `configs.typescript`) applies all of them to
 * `**\/*.aktion.ts` and `**\/*.aktion.js`:
 *
 * ```js
 * import aktionEslint from "aktion-runtime/eslint";
 * import tseslint from "typescript-eslint";
 * import unicorn from "eslint-plugin-unicorn";
 *
 * export default [
 *   ...tseslint.configs.recommendedTypeChecked,
 *   unicorn.configs.recommended,
 *   {
 *     // `aktion/props-literal` reads the type checker; without type
 *     // information it reports nothing. Root config files (this one,
 *     // `vite.config.ts`) sit outside a scaffold's tsconfig `include`, so the
 *     // project service must be allowed a default project for them.
 *     languageOptions: {
 *       parserOptions: {
 *         projectService: { allowDefaultProject: ["*.config.js", "*.config.ts"] },
 *         tsconfigRootDir: import.meta.dirname,
 *       },
 *     },
 *   },
 *   // Last, so its overrides win over the rule sets above.
 *   ...aktionEslint.configs.typescript,
 * ];
 * ```
 *
 * Unlike `configs.recommended`, this preset also switches rules ON, as
 * errors that override the consumer's own settings for these files: core
 * `object-shorthand` in `properties` mode and `unicorn/switch-case-braces` in
 * `avoid` mode (see `aktionTypeScriptRules`). The unicorn one needs
 * `eslint-plugin-unicorn` registered as `unicorn`; without it, follow the
 * preset with `{ files: ["**\/*.aktion.ts", "**\/*.aktion.js"], rules: {
 * "unicorn/switch-case-braces": "off" } }`. The two rules are also exported
 * as `aktionPropsLiteralRule` and `aktionRouterLiteralRule`.
 */

export { aktionProcessor } from "./eslint/processor.js";
export { aktionRecommendedRules, aktionTypeScriptRules } from "./eslint/rules.js";
export { aktionGlobals, type AktionGlobalAccess } from "./eslint/globals.js";
export { aktionPropsLiteralRule } from "./eslint/props-literal.js";
export { aktionRouterLiteralRule } from "./eslint/router-literal.js";
export { findBareExportInsertions, type ExportInsertion } from "./eslint/scan.js";
export { aktionCompilerCheckRules, aktionLinkOrderRules, aktionTwinOfSourceGlob } from "./eslint/with-aktion.js";
export {
  applyInsertions,
  computeLineStarts,
  lineColumnToOffset,
  offsetToLineColumn,
  rangeOverlapsInsertion,
  toOriginalOffset,
  type Insertion,
} from "./eslint/remap.js";

import type { ESLint, Linter } from "eslint";
import { aktionGlobals, type AktionGlobalAccess } from "./eslint/globals.js";
import { aktionProcessor } from "./eslint/processor.js";
import { aktionPropsLiteralRule } from "./eslint/props-literal.js";
import { aktionRouterLiteralRule } from "./eslint/router-literal.js";
import { aktionRecommendedRules, aktionTypeScriptRules } from "./eslint/rules.js";
import {
  aktionCompilerCheckRules,
  aktionLinkOrderRules,
  extendSourceBlock,
  findTypeScriptParser,
  isTypeScriptParser,
  NODE_ONLY_GLOBALS,
  registersPlugin,
  typeAwareRulesOff,
} from "./eslint/with-aktion.js";

/**
 * ESLint flat-config-compatible plugin object, mirroring the public shape of
 * other processor-based ESLint plugins (e.g. `eslint-plugin-markdown`'s
 * `configs.recommended`).
 *
 * `configs.recommended` covers the two DSL-general blocks — routing `.aktion`
 * files through the processor, and the ten rule overrides every consumer
 * needs plus the names the runtime injects (`aktionGlobals`, so `no-undef` stays
 * usable) — but deliberately stops short of wiring a parser for the
 * processor's virtual `.ts` block: `aktion-runtime` has no opinion on, and no
 * dependency on, which JS/TS parser a consumer uses. Add that block yourself (see the
 * module doc comment above for the exact shape) — flat config merges every
 * config object matching the same `files` glob, so your own
 * `**\/*.aktion/*.ts` block combines with the one `configs.recommended`
 * already provides.
 *
 * `configs.typescript` (`aktionTypeScriptConfig`) is the counterpart for
 * `.aktion.ts`/`.aktion.js` modules, and `rules` holds the plugin's two rules,
 * addressed as `aktion/props-literal` and `aktion/router-literal`. `globals`
 * is the same record the entry exports as `aktionGlobals`, for a consumer that reads
 * it off the plugin instead of importing it.
 */
const aktionEslintPlugin: ESLint.Plugin & { globals: Readonly<Record<string, AktionGlobalAccess>> } = {
  meta: {
    name: "aktion-runtime",
    version: "0.1.0",
  },
  processors: {
    aktion: aktionProcessor,
  },
  rules: {
    "props-literal": aktionPropsLiteralRule,
    "router-literal": aktionRouterLiteralRule,
  },
  globals: aktionGlobals,
};

// Assigned after the object literal above (rather than inline) because this
// config's first entry registers the plugin BY REFERENCE
// (`plugins: {aktion: aktionEslintPlugin}`) — the same self-reference pattern
// `eslint-plugin-markdown`'s own `lib/index.js` uses for its
// `configs.recommended`.
const recommendedConfig: Linter.Config[] = [
  {
    name: "aktion/recommended/plugin",
    plugins: {
      aktion: aktionEslintPlugin,
    },
  },
  {
    name: "aktion/recommended/processor",
    files: ["**/*.aktion"],
    processor: "aktion/aktion",
  },
  {
    name: "aktion/recommended/rules",
    files: ["**/*.aktion/*.ts"],
    languageOptions: {
      globals: { ...aktionGlobals },
    },
    rules: {
      ...aktionRecommendedRules,
    },
  },
];

/**
 * The flat-config preset for `.aktion.ts` / `.aktion.js` modules: registers
 * the plugin (by reference, like `configs.recommended`) and applies
 * `aktionTypeScriptRules` plus `aktion/props-literal` and
 * `aktion/router-literal` to exactly those two extensions — not to the processor's virtual `**\/*.aktion/*.ts` blocks
 * (whose basename is `0_eslint-aktion.ts`) and not to host `.ts`/`.js` code.
 *
 * It sets no parser and no `parserOptions`: these are real `.ts`/`.js` files
 * the consumer's own TypeScript/JavaScript blocks already cover, and
 * `aktion/props-literal` simply does nothing where those blocks provide no
 * type information (`aktion/router-literal` needs none). Spread it AFTER the consumer's rule sets so its overrides
 * win, and see `aktionTypeScriptRules` for the two entries it switches on and
 * the one that needs `eslint-plugin-unicorn`.
 */
export const aktionTypeScriptConfig: Linter.Config[] = [
  {
    name: "aktion/typescript/plugin",
    plugins: {
      aktion: aktionEslintPlugin,
    },
  },
  {
    name: "aktion/typescript/rules",
    files: ["**/*.aktion.ts", "**/*.aktion.js"],
    rules: {
      ...aktionTypeScriptRules,
      "aktion/props-literal": "error",
      "aktion/router-literal": "error",
    },
  },
];

/** Options of `withAktion`. Every one is optional. */
export interface WithAktionOptions {
  /**
   * The parser for `.aktion` files. Defaults to the `typescript-eslint` parser
   * the given config already uses; a config that uses none lints `.aktion`
   * files with ESLint's own parser, which reads Aktion source that carries no
   * type syntax.
   */
  parser?: Linter.Parser;
  /**
   * Host globals a program reads, merged after `aktionGlobals` (which leaves
   * the host globals out, see its documentation): `{ window: "readonly",
   * document: "readonly" }`.
   */
  globals?: Linter.Globals;
  /** Rule settings appended last to the Aktion block, so they win over everything `withAktion` sets. */
  rules?: Linter.RulesRecord;
  /**
   * Also apply `aktionTypeScriptConfig`'s overrides to `*.aktion.ts` and
   * `*.aktion.js` (default `true`). Without a `unicorn` plugin in the config,
   * its `unicorn/switch-case-braces` entry is turned off instead of failing.
   */
  modules?: boolean;
}

/**
 * Make an existing flat config lint `.aktion` files, with the parser, rule
 * sets and plugins the config already has.
 *
 * Configs such as XO's key every rule block by file extension, so a static
 * `{ files: ["**\/*.aktion"], rules: … }` block applies none of them: a package
 * cannot ship a ready-made `.aktion` config for them, but it can rewrite the one
 * they have. `withAktion(config)` returns a new array that
 *
 * 1. adds the `.aktion` twin of every JavaScript / TypeScript source glob to the
 *    `files` of the config's blocks (`**\/*.{js,mjs}` gains `**\/*.aktion`,
 *    `tests/**\/*.ts` gains `tests/**\/*.aktion`; a block with no `files`, a
 *    glob that names files rather than an extension, and a block that already
 *    lists the twin are left alone), so those blocks' rules apply to `.aktion`;
 * 2. appends ONE Aktion block for `**\/*.aktion` carrying the parser, `ecmaVersion`
 *    and `sourceType`, `aktionGlobals` (plus `options.globals`, with the Node-only
 *    names switched off), every rule of the config that needs type information
 *    switched off (those declaring `meta.docs.requiresTypeChecking`; one that
 *    needs type information without saying so, such as eslint-react's
 *    `no-leaked-conditional-rendering`, goes in `options.rules`), the compiler
 *    checks `typescript-eslint` turns off (`aktionCompilerCheckRules`, notably
 *    `no-undef`) switched back on when that parser is in use,
 *    `aktionTypeScriptRules`' turn-offs and `aktionRecommendedRules` (grammar
 *    incompatibilities, behaviour-changing autofixes and DSL idioms),
 *    `aktionLinkOrderRules` (import order is link order) and `options.rules`;
 * 3. appends the `.aktion.ts` / `.aktion.js` overrides of `aktionTypeScriptConfig`
 *    unless `options.modules` is `false`.
 *
 * `.aktion.ts` and `.aktion.js` need no `files` rewrite: their extension is
 * `.ts` / `.js`, so the config's own blocks already match them.
 *
 * The input is not changed, and `.aktion` is not routed through the processor:
 * files are linted as written, so bare top-level `export NAME = …` (the legacy
 * form) is a parse error. Declare bindings with `const` / `let`, or use
 * `configs.recommended` for the processor. A `**\/*.aktion` entry in the config's
 * ignores is not removed; delete it yourself. The plugin is registered as
 * `aktion`, so a config that already registers another plugin under that name
 * needs it renamed.
 *
 * ```js
 * import { withAktion } from "aktion-runtime/eslint";
 * import xo from "xo/eslint-adapter";
 *
 * export default withAktion(xo, { globals: { window: "readonly", document: "readonly" } });
 * ```
 */
export function withAktion(config: Iterable<Linter.Config>, options: WithAktionOptions = {}): Linter.Config[] {
  const blocks = [...config];
  const parser = options.parser ?? findTypeScriptParser(blocks);
  const nodeOnly = Object.fromEntries(NODE_ONLY_GLOBALS.map((name) => [name, "off" as const]));

  const aktionBlock: Linter.Config = {
    name: "aktion/with-aktion/aktion",
    files: ["**/*.aktion"],
    plugins: { aktion: aktionEslintPlugin },
    languageOptions: {
      ...(parser ? { parser } : {}),
      ecmaVersion: 2022,
      sourceType: "module",
      globals: { ...nodeOnly, ...aktionGlobals, ...options.globals },
      // The parser needs a project for type information, and `.aktion` files are in none.
      ...(parser ? { parserOptions: { project: false, projectService: false } } : {}),
    },
    rules: {
      ...typeAwareRulesOff(blocks),
      ...(isTypeScriptParser(parser) ? aktionCompilerCheckRules : {}),
      // The same evaluator runs `.aktion` and erased `.aktion.ts`, so the
      // TypeScript record's measured turn-offs (a rewrite that changes behaviour,
      // an idiom reported as a mistake) hold here too. Its two entries that switch
      // a rule ON are overwritten by the recommended record, which is spread after.
      ...aktionTypeScriptRules,
      ...aktionRecommendedRules,
      ...aktionLinkOrderRules,
      ...options.rules,
    },
  };

  const out = [...blocks.map(extendSourceBlock), aktionBlock];
  if (options.modules !== false) {
    const [plugin, rules] = aktionTypeScriptConfig;
    out.push(plugin!, {
      ...rules!,
      rules: {
        ...rules!.rules,
        ...(registersPlugin(blocks, "unicorn") ? {} : { "unicorn/switch-case-braces": "off" as const }),
      },
    });
  }
  return out;
}

aktionEslintPlugin.configs = {
  recommended: recommendedConfig,
  typescript: aktionTypeScriptConfig,
};

export default aktionEslintPlugin;
