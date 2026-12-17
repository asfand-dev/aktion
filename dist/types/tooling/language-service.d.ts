import { ComponentLibrary } from '../library/types.js';
export interface Position {
    /** 1-indexed line number. */
    line: number;
    /** 1-indexed column number. */
    column: number;
}
export interface Diagnostic {
    line: number;
    column: number;
    message: string;
    /** `error` when the program will not render; `warning` is reserved for the future. */
    severity: "error" | "warning";
    /**
     * A stable code for a warning that is documented one by one (`W201`…`W208`, the
     * valid-JavaScript lints; see `lint-valid-javascript.ts` and `docs/errors.html#js-warnings`).
     * Absent on parse errors, schema errors and the older lints, which are named in prose.
     */
    code?: string;
}
/**
 * Switches for the lint pass (`getLintWarnings`, `getDiagnostics`). Every lint
 * not named here is always on.
 */
export interface LintOptions {
    /**
     * Report `bare-declaration`: a top-level binding written without
     * `let` / `const`. Default `true`; pass `false` to turn it off. The keyword is
     * optional to the runtime, but without it the source is not plain JavaScript.
     * Warning only: parsing, linking and rendering are unchanged.
     */
    bareDeclarations?: boolean;
    /**
     * Report `imported-state-write`: a write to a `$` atom the module imports
     * (`$open = true`, `$n += 1`, `$o.k = 1` where `$open`, `$n` or `$o` comes from
     * an `import`). The runtime accepts it and every importer shares one cell, but
     * JavaScript forbids assigning to an import, so JavaScript tooling flags it
     * (ESLint's `no-import-assign`). The warning suggests an exported setter action
     * in the owning module instead. Default `true`; pass `false` to turn it off.
     * It is a warning only: the write is documented and runs correctly, so parsing,
     * linking and rendering are unchanged. The `tools/validate-aktion*.mjs` CLIs
     * report it too (`--no-imported-state-writes` turns it off).
     */
    importedStateWrites?: boolean;
    /**
     * Report the valid-JavaScript warnings `W201`–`W208`: top-level `return`, a stray
     * `break` / `continue`, a name declared twice in one scope, `await` outside an
     * `async` function, `delete x`, a legacy octal literal (`010`), an assignment
     * to an optional chain (`a?.b = 1`) and a line starting with `-x` / `+x` that
     * JavaScript would continue the previous expression with. Each is accepted by
     * Aktion and rejected, or read differently, by JavaScript. Default `true`;
     * pass `false` to turn them all off. Warnings only.
     */
    validJavaScript?: boolean;
}
export interface CompletionItem {
    /** Insertion text (the user types this to accept). */
    label: string;
    /**
     * What kind of symbol this is. Useful when the host wants to render
     * different icons per kind (LSP / editor UIs typically display these).
     */
    kind: "component" | "prop" | "state" | "builtin" | "keyword";
    /** Short textual description. */
    detail?: string;
    /** Long-form documentation surfaced in a tooltip. */
    documentation?: string;
}
export interface HoverInfo {
    /** Markdown-friendly text rendered in the hover popup. */
    contents: string;
    /** Symbol kind for clients that prefer typed surfaces. */
    kind: "component" | "prop" | "state" | "builtin" | "unknown";
}
/**
 * Combine parse-level + schema-level diagnostics into one list. Every
 * entry has a `severity` field so editors can theme errors vs warnings
 * (in 0.5 every entry is currently `error` — there are no soft
 * warnings — but the surface stays future-proof).
 */
export declare function getDiagnostics(source: string, library: ComponentLibrary, options?: LintOptions): Diagnostic[];
/**
 * Static lint warnings for patterns the schema validator cannot flag. On by
 * default inside `getDiagnostics`; also exported standalone for hosts that want
 * only the soft warnings. Currently:
 *
 *   - `unknown-component` — a PascalCase call (`Cardd(...)`) that is neither a
 *     library component nor anything this document declares or imports.
 *     Requires `library`; skipped when it is omitted.
 *   - `shadowed-i18n` — a `function` / lambda parameter or `for…of` / `for…in`
 *     loop variable named the same as a binding destructured from `$i18n(...)`
 *     (typically `t`). Inside that scope the name resolves to the local, so a
 *     `t("key")` call quietly invokes the loop item instead of the translator.
 *     Only fires when `$i18n` is actually destructured in the program, so a
 *     plain `arr.map(t => …)` elsewhere is never flagged.
 *   - `awaited-value` — the RESULT of an `await` being used. `await` parses so
 *     that JavaScript-shaped source still compiles, but it does not suspend:
 *     bodies run synchronously and nothing unwraps the thenable, so the value is
 *     the PROMISE. `const ok = await $util.copy(v)` is therefore always truthy.
 *     A bare `await f()` whose value is discarded is not flagged — only a use.
 *   - `invalid-regexp` — a regular expression whose pattern or flags the engine
 *     rejects: a `/…/flags` literal, `new RegExp("…", "…")` or `RegExp("…", "…")`
 *     with string-literal arguments. The runtime swallows the `SyntaxError` and
 *     the expression becomes `null`, so a broken validator reads as "no match".
 *     The check constructs the RegExp with the RegExp engine of the Node that
 *     runs the linter, so what it accepts follows that Node's version (newer
 *     syntax such as duplicate named groups or `(?i:…)` modifiers is rejected
 *     before Node 23/24). A non-literal argument (`new RegExp(pattern)`) is
 *     skipped.
 *   - `continuation-line` — a line that starts with `(`, `[` or a template
 *     literal right after an unterminated statement. JavaScript continues the
 *     previous expression (`f⏎(1)` is `f(1)`); Aktion ends the statement at the
 *     line break, so it is two statements.
 *   - `bare-declaration` (on by default; `{ bareDeclarations: false }` turns it off) — a top-level
 *     binding written without `let` / `const`: `export B = 1`, `export $s = 4`, or the first `y = 4` of a name. The
 *     keyword is optional to the runtime (it changes nothing about reactivity),
 *     but without it the source is not plain JavaScript, and the formatter now
 *     keeps the keyword it finds. Later plain assignments to an existing binding
 *     (`y = 5`), and assignments to a name a `function`, `import`, `var`, `let` or
 *     `const` declares, are ordinary writes and are not flagged. Warning only:
 *     parsing is unchanged, so bare `$x = 0` programs keep running.
 *   - `imported-state-write` (on by default; `{ importedStateWrites: false }` turns it off) — a write
 *     to a `$` atom this module imports: an assignment, a compound assignment, `++`
 *     / `--`, or a write through a property (`$o.k = 1`). Warning only; see
 *     {@link lintImportedStateWrites}.
 *   - `W201`–`W207` (on by default; `{ validJavaScript: false }` turns them off) —
 *     constructs Aktion accepts and a JavaScript module rejects: a top-level `return`,
 *     a `break` / `continue` outside a loop, a `let` / `const` name declared twice in a
 *     scope, `await` outside an `async` function, `delete x`, a legacy octal literal
 *     (`010`) and an assignment to an optional chain (`a?.b = 1`). Each warning
 *     carries its `code`; see `lint-valid-javascript.ts`. `W208` is `continuation-line`
 *     for a line starting with a negative number (`a⏎-1`, which JavaScript reads as `a - 1`).
 */
export declare function getLintWarnings(source: string, library?: ComponentLibrary, options?: LintOptions): Diagnostic[];
/**
 * Completion items for the cursor position `position`. Heuristics are
 * intentionally simple — the prompt + the closed schema (§16) make
 * deep static analysis unnecessary:
 *
 *   - After `$` → the reactive-atom hint + the `$`-builtin catalog.
 *   - Inside a component call's trailing `{ … }` props object → that
 *     component's prop names, FOLLOWED BY the general list (so you can
 *     still reference components / atoms / actions in prop values).
 *   - Everywhere else (top of line, inside a `[ … ]` children array, a
 *     `( … )` argument list) → the general list: author-declared symbols,
 *     keywords, and the full component library. Components are ALWAYS
 *     offered here — a children array like `Column([ Sidebar() ])` is the
 *     most common authoring position, so suppressing components there
 *     (the old behaviour) broke the headline autocomplete.
 */
export declare function getCompletions(source: string, position: Position, library: ComponentLibrary): CompletionItem[];
/**
 * Hover info for the symbol under the cursor. Returns `null` when the
 * cursor is not over a recognised symbol.
 */
export declare function getHoverInfo(source: string, position: Position, library: ComponentLibrary): HoverInfo | null;
