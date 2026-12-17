# Changelog

All notable changes to **Aktion** are documented here in plain language.
Each entry is dated and summarises what was added, changed, or fixed.

---

## [0.13.0](https://github.com/asfand-dev/aktion/compare/v0.12.2...v0.13.0) (2026-12-17)


### Features

* **compiler:** import text and URL assets from .aktion modules ([#56](https://github.com/asfand-dev/aktion/issues/56)) ([d832831](https://github.com/asfand-dev/aktion/commit/d83283138743b99a4999b0e09dcf0da9d2abe2b3))
* **eslint:** add withAktion to lint .aktion files with an existing flat config ([#58](https://github.com/asfand-dev/aktion/issues/58)) ([7ae3ad4](https://github.com/asfand-dev/aktion/commit/7ae3ad4485bc0a69f00be48c6099f491ab22cdfa))
* **lint:** warn about code that parses in Aktion but is not valid JavaScript ([#60](https://github.com/asfand-dev/aktion/issues/60)) ([0a687a6](https://github.com/asfand-dev/aktion/commit/0a687a627db7f2556420a7afb4c32076f3ba0849))
* **parser:** accept a parenthesised assignment as an arrow body ([#57](https://github.com/asfand-dev/aktion/issues/57)) ([b56c9e2](https://github.com/asfand-dev/aktion/commit/b56c9e20030d7495509e9eb375d4f49a76082bc3))


### Bug Fixes

* **parser:** name effects by their ordinal in the module, not their position ([#59](https://github.com/asfand-dev/aktion/issues/59)) ([a3db549](https://github.com/asfand-dev/aktion/commit/a3db5492a7a368df04ca835707ce573ef0cace0a))

## 2026-12-17

### Effect Names No Longer Depend On Where They Are Written

- The key Aktion generates for each `$effect(...)` was built from its line and column (`__effect_L12_C3`), so reformatting a file changed the compiled program. It is now the effect's number within its module (`__effect_1`, `__effect_2`, …), in source order; an imported module's effects, nested ones included, carry the `a<id>_` prefix the linker adds, so they cannot replace an effect of the entry module. An effect still runs, re-runs and cleans up exactly as before, and error locations and the DevTools label (`effect @ L3:C1`) still show its line and column.
- The name appears in the `source` of an effect error handed to `errorHook` and in the DevTools effect key, so anything that matched `__effect_L…_C…` there needs the new form.

### Import SVGs And Images Straight Into `.aktion` Modules

- A module can now import a data file directly: `import logo from "./logo.svg" with { type: "text" }` gives the file's contents as a string for `Svg(logo)`, and `import hero from "./hero.png" with { type: "url" }` gives the address the file is served from for `Image(hero, "Hero")`. No generated code or host glue is needed, and two modules that import the same file share one copy.
- Text imports accept `.svg`, `.txt` and `.json` up to 256 KiB; URL imports accept `.png`, `.jpg`, `.jpeg`, `.webp`, `.avif`, `.gif`, `.svg` and `.ico`. The `with { type }` clause is required; it is the only default import Aktion has, and every other default import still reports the same error.
- With the Vite plugin, URL imports go through Vite's normal asset handling, so file hashing, `base` and `assetsInlineLimit` work as for any other asset. A text import is a watched file, so editing the SVG rebuilds the modules that use it. In tests and other non-Vite code the URL is the file's path from the project root.
- Importing an asset the old way (a named import of an `.svg`, or of a `.json`) now says how to import it as an asset instead of failing with a parse error or a generic native-module message. Importing `.ts`, `.js`, `.css` and `.wasm` files is still refused.
- `aktion-dts` types an exported constant that holds an imported asset as `string`, and the formatter, language service and editor go-to-definition understand the new form. `aktion-runtime/aktion-modules` also declares `*.txt` as a string module for `.aktion.ts` files.

---

## 2026-12-15

### Legal Pages And Privacy For The Documentation Site

- Added the legal pages a site served in Germany and the rest of the EU needs: a **Legal Notice** (Impressum), a **Privacy Policy**, a **Cookies & Storage** page, **Terms of Use**, and a **Licenses & Notices** page. They are linked from the footer of every page and from the sidebar.
- The documentation site sets no cookies while you browse and no longer contacts Google, Cloudflare or any other third party just because a page was opened. Fonts, Font Awesome icons, the code editor and the animation library are now served from the site itself, and their licences are included.
- Things that really live on other servers — sample photos, public APIs used by the demos, avatars, maps — stay blocked until the visitor clicks **Allow third-party content**. The choice is remembered for 180 days and can be withdrawn on the Cookies & Storage page. Pages keep working while content is blocked.
- Nothing is written to the browser's local storage until the visitor does something that needs it, such as choosing a theme. The onboarding checklist demo used to save on page load; it now saves only when a step is changed.
- The MUI, Bootstrap and Tailwind previews on the home and UI providers pages load only after a click on **Load live previews**, because they pull code from public CDNs.
- The playground's preview frame uses the site's own fonts and icons as well.
- Replaced the real people's names in the Team directory demo with fictional ones.

### Chat Bot: Clear Notice And Safer Share Links

- The chat bot page now explains that messages, attachments and the visitor's IP address go to OpenRouter and on to the chosen AI provider, and asks for a one-time acknowledgement before the first message. Replies are labelled as AI-generated.
- Fixed "Open in playground" and "Share" links from the chat bot putting the generated program in the web address where servers can log it. It now travels after the `#`, which browsers never send to a server.

### Privacy And Self-Hosting For Apps Built With Aktion

- You can now serve Font Awesome yourself: add one `<link rel="stylesheet" data-rui-font-awesome …>` to the page and Aktion no longer contacts the CDN. Before, the CDN stylesheet was always added, even next to a self-hosted copy.
- A theme font family that your page already declares with its own `@font-face` is no longer requested from Google Fonts. When every family is declared, no request is made at all.
- The deployment guide has a new **Privacy & self-hosting** section listing every outside host the library can contact (icons, theme fonts, generated avatars, maps, a CDN-hosted bundle) and how to avoid each one.
- The `create-aktion` and `aktion-language-server` packages now ship the MIT licence file.

### Warnings That Say Where A Program Is Not Valid JavaScript

- The `bare-declaration` warning is now on by default. A top-level binding written without `let` or `const` (`$count = 0`, `export LIMIT = 3`) is reported by `getDiagnostics`, `getLintWarnings`, the language server and both `validate-aktion` tools. It is a warning only: the program parses, links and runs exactly as before, and the tools still exit 0. Pass `{ bareDeclarations: false }` (or `--no-bare-declarations`) to turn it off. **A CI job that treats warnings as errors will start failing on programs that use the keyword-less form until they are migrated or the option is switched off.**
- New warnings `W201`–`W207` flag things Aktion accepts and a JavaScript module rejects: a top-level `return`, a `break` or `continue` outside a loop, a `let` or `const` name declared twice in one scope, `await` outside an `async` function, `delete x`, a legacy octal number such as `010` (JavaScript reads it as 8, Aktion as 10), and an assignment to an optional chain (`a?.b = 1`). Each warning carries its `code`, and the list is in the error guide. They are on by default; `{ validJavaScript: false }` (or `--no-valid-javascript`) turns them off. The same warning-treated-as-error note applies. Nothing becomes a parse error. `W204` tells a function declaration to be marked `async`, and tells an arrow or an `$effect` callback (which cannot be `async`) to chain Promises with `.then(...)`.
- `continuation-line` now also catches a line that starts with a negative number after a statement with no terminator (`const a = 1` followed by `-1`). JavaScript reads that as `1 - 1`; Aktion makes two statements (`W208`).
- `async function` is now kept by the formatter. It used to be dropped, which left an `await` in a plain function.
- The language server's outline, rename and references now see an atom declared with a keyword (`let $count = 0`, `export let $open`), not only the keyword-less form.
- The system prompt, the agent skill, the README and every bundled demo and template now write `let` and `const`. Their compiled programs are unchanged. The ESLint preset also turns `unicorn/consistent-boolean-name` off: once an atom is declared with `let`, its autofix would rename `$joined` to `isIs$joined`, which does not parse.

### `withAktion`: Lint `.aktion` Files With The ESLint Config You Already Have

- `aktion-runtime/eslint` now exports `withAktion(config, options?)`. Shared configs such as XO key their rule blocks by file extension, so a static `**/*.aktion` block in a shareable config applied none of their rules. `withAktion` instead adds `**/*.aktion` to your JavaScript and TypeScript blocks (a block scoped to `tests/**` stays scoped to it) and appends one Aktion block with your parser, the runtime's globals, and the rule turn-offs Aktion needs. Pass `{ globals }` for host globals such as `window`, `{ rules }` for the last word, `{ parser }` when your config has no `typescript-eslint` parser, and `{ modules: false }` to leave `.aktion.ts` and `.aktion.js` alone.
- Rules that need type information are switched off for `.aktion` files, the checks `typescript-eslint` leaves to the compiler (`no-undef`, `no-const-assign`, …) are switched back on, Node-only names such as `process` are undefined, and import sorters (`import-x/order`, `import/order`) are off because import order is link order. These are also exported as `aktionCompilerCheckRules` and `aktionLinkOrderRules`.
- Checked against `route`, `params`, `outlet`, `children`, `slots` and `cleanup` being missing from the exported globals: they are all in `aktionGlobals` (since 0.10.0), and a new test fails if one goes missing again.
- The README's ESLint section describes the helper and what it changes.

## [0.12.2](https://github.com/asfand-dev/aktion/compare/v0.12.1...v0.12.2) (2026-12-04)


### Performance Improvements

* cut repeated work in compile, validation, theme, render and call paths ([#51](https://github.com/asfand-dev/aktion/issues/51)) ([37792c2](https://github.com/asfand-dev/aktion/commit/37792c2419e3ea7dfbcd39b6b0f9082c9cc79d83))

## 2026-12-15

### Parenthesised Assignment As An Arrow Body

- An arrow function whose body is one assignment in parentheses, `() => ($x = 1)` or `{ onClick: () => ($n += 2) }`, now parses and runs exactly like `() => $x = 1`. Prettier rewrites the bare form into this one, so formatting a program with Prettier no longer breaks it. Only that shape is accepted: an assignment anywhere else inside an expression (`y = ($x = 1)`, `($x = 1) + 2`, `f(($x = 1))`) is still an error.

## 2026-12-04

### Faster Test Probes, Mounts And Calls

- `compileAktionSource` and `compileAktionFile` now remember the compiled result of each module per path and text, so a test suite that links an inline probe for every test parses each imported module once instead of once per call. Every link still gets its own copy of the tree; pass `moduleCache: false` to compile every module from scratch. The cache also wraps any `frontends` you pass in (it is keyed by the frontend object), so a custom frontend that depends on state outside its `source` and `path` arguments should opt out.
- Mounting a compiled program again no longer re-validates its component calls: the result is remembered per program and component library.
- A program that declares `$theme({...})` now writes only the theme variables that changed on each render instead of clearing and rewriting all of them. A changed or dropped token, a `theme` attribute or `setTheme()` change, and a DevTools token edit all still end with the script's tokens applied. Host code that wipes the element's inline style no longer gets the script's tokens re-applied on every render, only when a token changes.
- A new `$http` or `$query` resource no longer triggers a second, full render the moment its first request starts. It is already in the `loading` state when the render that created it reads it, so the screen is unchanged; a refetch, and the end of every request, still re-render as before. A render counter or profiler therefore sees one render fewer for each new resource.
- Re-rendering no longer looks children up by position through `childNodes` while it reconciles them, which jsdom serves through a slow proxy; it walks the sibling chain instead. The resulting DOM is the same.
- `getByText`, `queryByText`, `findByText` and their `All` variants in `aktion-runtime/test` compute each element's text once per query instead of once per ancestor, so a text query on a large screen no longer re-walks every subtree. Which elements match is unchanged.
- Calling a function, lambda, action or component no longer copies the caller's local names into a scratch map and back; the call runs on one copy and the caller's own map is put back afterwards. The scoping rules are unchanged: a callee never changes a caller's locals, and a deferred callback still sees the loop variable it was created with.

## [0.12.1](https://github.com/asfand-dev/aktion/compare/v0.12.0...v0.12.1) (2026-11-25)


### Bug Fixes

* **plugin:** keep module paths absolute for coverage and carry error-location names in sourceNames ([#48](https://github.com/asfand-dev/aktion/issues/48)) ([cc70bb7](https://github.com/asfand-dev/aktion/commit/cc70bb73f5294a41474771317f2eccc1f031bffc))

## [0.12.0](https://github.com/asfand-dev/aktion/compare/v0.11.0...v0.12.0) (2026-11-20)


### Features

* **runtime:** attach .aktion file, line and column to runtime errors and add an element error hook ([#46](https://github.com/asfand-dev/aktion/issues/46)) ([3467bf9](https://github.com/asfand-dev/aktion/commit/3467bf9ba538b4f1b6e7f9a943f954b65cd23392))

## 2026-11-20

### Coverage Names Restored After Error Locations

- Fixed a regression in 0.12.0: the Vite plugin wrote project-relative module paths into `CompiledProgram.path` and `program.sources`, so coverage reports named modules inside the project root `src/app.aktion` while modules outside it (a shared library) kept their absolute paths. A coverage filter that tests for `<project>/src/` then dropped the project's own modules, and its line and function coverage fell far below the real figure.
- `path` and `program.sources` are absolute again, as in 0.11.0, and DevTools and coverage name modules by them. The project-relative names now travel in a new optional `CompiledProgram.sourceNames`, index-aligned with `program.sources`, which is what error locations, the `error` event's `file` and `errorHook`'s `sourceText(file)` use. A compiled program without `sourceNames` (an older build) falls back to `program.sources`, so error locations keep working there.

## 2026-10-27

### Error Locations for Hosts

- Errors thrown by an Aktion program now carry the `.aktion` file, line and column where they happened, plus the chain of functions they unwound through. They are available as `location` and `frames` in `$util.onError` and through the new `getAktionErrorInfo(error)`.
- A program's `$util.onError` sink now also fires for those formerly log-only failures (a failing component, effect, `$http` callback or top-level statement), once per error, with `source` naming where it happened.
- Added `element.errorHook`, which lets the embedding page see errors the runtime used to only log: component, effect, `$http` callback and top-level failures. It receives the original error and, when the app is built with devtools on, `sourceText(file)` so a reporter can show the lines around the failure.
- **Breaking:** `ErrorBoundary`'s `onError` now receives the original error instead of a generic "[render error in X]" message when a built-in component failed to render.
- The `error` event's `errors` entries now include the module `file` for compiled and linked programs.
- The Vite plugin now writes project-relative module paths into the compiled program, so error locations never carry build-machine paths. Its source map still shows the `.aktion` file in the browser's Sources panel but no longer claims that every generated line maps to the top of the file.

## [0.11.0](https://github.com/asfand-dev/aktion/compare/v0.10.0...v0.11.0) (2026-10-13)


### Features

* **parser:** support export lists and re-exports ([#42](https://github.com/asfand-dev/aktion/issues/42)) ([582ef3a](https://github.com/asfand-dev/aktion/commit/582ef3a5c92ed11a097a41462a7d0bc6ce5bd44f))
* **validator:** report writes to imported state by default and suggest setter actions ([278a941](https://github.com/asfand-dev/aktion/commit/278a941f0bdaf0b03be505dfc960a078e5dd2641))

## 2026-10-10

### Export Lists and Re-exports

- Added `export { a, b as c }`, `export { x } from "./m.aktion"`, `export { x as y } from "…"` and `export * from "…"`, so a barrel file can gather a library behind one import. A list exports names the module already declares and behaves exactly like `export` before the declaration, including for `$` atoms. A re-export is linked where the statement stands, like an import. Exporting an undeclared or duplicate name, or re-exporting a name the source lacks, is a link error; `export * as ns` is rejected because Aktion has no namespace objects.

### Finding Writes to Imported State

- Added an `imported-state-write` lint warning, on by default. It flags a write to a `$` atom that a module imports and suggests an exported setter action in the owning module, which is valid JavaScript where the direct write is not.
- It is a warning only and the direct write keeps running. Pass `{ importedStateWrites: false }` to `getLintWarnings` or `getDiagnostics`, or `--no-imported-state-writes` to `validate-aktion.mjs` or `validate-aktion-app.mjs`, to turn it off. A CI job that treats validator warnings as failures will start reporting direct writes to imported atoms, so turn the lint off there until they are migrated.
- The warning says the setter belongs in the module that declares the atom, assigned under that module's own name, and that a barrel which re-exports the atom must re-export the setter too (a setter written in the barrel under the barrel's name writes nothing). The lint reads one file, so it cannot tell a barrel from the declaring module and says so.
- A `let` or `const` of an imported `$` name inside a function, handler or block is flagged like an assignment: `$` names have no scope, so it writes the shared atom instead of declaring a local.
- The modules page now compares the setter action, the store property and the direct write on the real runtime, including effects, top-level calls and calls while rendering.

## [0.10.0](https://github.com/asfand-dev/aktion/compare/v0.9.0...v0.10.0) (2026-10-08)


### Features

* **eslint:** export the injected runtime globals ([#32](https://github.com/asfand-dev/aktion/issues/32)) ([3ee4aff](https://github.com/asfand-dev/aktion/commit/3ee4aff0a3017f0b8c9f8edecc44b0a25b69c0d2))
* **parser:** clear errors for this, super, debugger and block statements ([#35](https://github.com/asfand-dev/aktion/issues/35)) ([a3d8fa1](https://github.com/asfand-dev/aktion/commit/a3d8fa12730c765e64459aa010afac2df7cffe45))
* **types:** precise TypeScript types for the whole DSL surface, plus TS/JS authoring fixes ([#30](https://github.com/asfand-dev/aktion/issues/30)) ([bc98061](https://github.com/asfand-dev/aktion/commit/bc980610e7babd3c26f1f440e212ca2dec26f735))
* **validator:** warn about regular expressions the engine rejects ([#31](https://github.com/asfand-dev/aktion/issues/31)) ([3c09060](https://github.com/asfand-dev/aktion/commit/3c09060c837fdbe9ea449090438053b20e42b101))
* **validator:** warn on top-level declarations written without let/const ([#34](https://github.com/asfand-dev/aktion/issues/34)) ([1e072e4](https://github.com/asfand-dev/aktion/commit/1e072e4b95e65d81f0f25c7c5b02a0e7fa4eb4c4))


### Bug Fixes

* **prompt:** stop telling the model that every program is valid JavaScript ([#36](https://github.com/asfand-dev/aktion/issues/36)) ([530b095](https://github.com/asfand-dev/aktion/commit/530b0957b35f360d0570d5722ea72dcc49d42dd8))
* **runtime:** make the state-write-during-render warning describe the real cause ([#37](https://github.com/asfand-dev/aktion/issues/37)) ([74cc08a](https://github.com/asfand-dev/aktion/commit/74cc08a22f0e883f019b33381e49a811fd5e997f))

## 2026-10-06

### ESLint Knows the Names Aktion Injects

- `aktion-runtime/eslint` now exports `aktionGlobals`: every name an Aktion
  program uses without an import, in the shape ESLint's
  `languageOptions.globals` expects. It covers all components, the
  `$`-builtins, `route`, `params`, `outlet`, `children`, `slots`, `cleanup`,
  the tracked timers, and `atob`, `btoa`, `console` and `structuredClone`.
- `configs.recommended` applies it to `.aktion` files, so `no-undef` works out
  of the box and you no longer need to keep your own list in step with the
  runtime. It is also available as `aktionEslint.globals`.
- Only `structuredClone` of those last four is provided by the runtime itself;
  `atob`, `btoa` and `console` are policy-gated host globals like `URL`,
  listed because the generated `globals.d.ts` declares them. Other host
  globals such as `document` or `window` are not included; your environment
  supplies those.
- The list is built from the DSL manifest alone, so the ESLint entry stays
  small, and tests check the manifest against what the runtime binds. The
  manifest gained a `hostGlobals` list so the generated `globals.d.ts` and the
  ESLint globals declare the same host names.

### Invalid Regular Expressions Are Now Flagged

- A regular expression the JavaScript engine rejects used to fail silently:
  the runtime swallowed the `SyntaxError` and the expression became `null`, so
  `/[(]/v.test(s)` just read as "no match". The language service now warns
  about it, with the engine's reason — for a `/…/flags` literal,
  `new RegExp("…", "…")` and `RegExp("…", "…")` whose pattern and flags are
  string literals. Bad patterns (including ones that only fail under the `v`
  flag) and bad flags are both caught.
- It is a warning, never an error, and computed arguments
  (`new RegExp(pattern)`) are skipped because they cannot be judged without
  running the program. The verdict comes from the RegExp engine of the Node
  that runs the linter, so syntax newer than that Node is reported too.

### Validators Warn About Declarations Without `let` or `const`

- The validators (`tools/validate-aktion.mjs` and `tools/validate-aktion-app.mjs`)
  now warn about a top-level assignment that declares a binding without a
  keyword: `export B = 1`, `export $s = 4`, or the first `y = 4` of a name. The
  runtime still accepts all of these and behaves exactly as before, but without
  the keyword the file is not plain JavaScript. Later plain assignments to a name
  that already exists (`y = 5`) are ordinary writes and are not flagged, nor are
  assignments to a name a `function`, hook, `import`, `var`, `let` or `const`
  declares, the writable legacy roots `aktion` and `theme`, or `let a` with no
  value. A keyword-less `for (item of items)` head is not covered.
- The message says what to write, and only suggests a keyword that still works:
  `let` for a `$` atom or a name written again (including `+=`, `++` and a
  keyword-less `for (x of …)` head), `const` for a name nothing else writes, with
  `export` in front for an export. An `export` of a name that is already declared
  is told to put the `export` on the declaration and drop it from the assignment, since
  dropping it alone would take the name out of the module's exports. A `const`
  declaration is told to become `let`, an import to be imported under another
  local name (naming the imported name, so `import { X as B }` becomes
  `import { X as … }`), and a destructured name to be declared on its own, since
  an import or a destructuring cannot carry `export`. Since the formatter keeps
  declaration keywords, adding them is a mechanical edit.
- It is a warning, so a validator run still exits 0; `--no-bare-declarations`
  leaves it out of the report.
- `getLintWarnings` and `getDiagnostics` take the same check as an opt-in:
  `{ bareDeclarations: true }`. It is off by default, because the system prompt,
  the agent skill and the bundled demos all teach the keyword-less `$x = 0`.

### Clear Errors for Syntax Aktion Does Not Have

- **Breaking:** `this`, `super` and `debugger` are now parse errors at the word,
  with a message that says what to do instead (pass the value as a parameter,
  call the function directly, log with `$console.log`). They used to parse
  silently: `this.x` read `null`, `super.foo()` called nothing and `debugger`
  did nothing. This covers reading the word and declaring it as a name
  (`this = 1`, `let this`, a parameter, a destructured name, an import
  specifier, the object shorthand `{ this }`). Property names are unaffected
  (`o.this`, `{ this: 1 }`). A `.aktion.js` / `.aktion.ts` module reports a read
  of any of the three as E103 (new messages for `super` and `debugger`), next to
  its other diagnostics.
- A block statement in a `.aktion` file (`{ … }` at the start of a
  statement that is not an object literal, such as the `case X: { … }` form
  ESLint's `no-case-declarations` asks for) now reports "Aktion has no block
  statements or block scoping" at the `{`, followed by what to do (hoist the
  body out of the braces, or move it into a function). It used to report
  `Expected Punctuation ":" but got Identifier "y"` at some token inside,
  followed by a cascade of `Unexpected token "}"` errors. Block scoping is still
  not supported; only the message and the position changed. A statement that
  starts with `{` and fails for another reason keeps its own error.
- The error for `export { … }` and `export { … } from …` no longer suggests the
  bare `export $count = 0`. It says re-export lists are not supported and shows
  the declared forms: `export let $count = 0`, `export const NAME = …`,
  `export function Foo() {…}`.
- New validator warning for a line that starts with `(`, `[` or a template
  literal right after an unterminated statement. JavaScript continues the
  previous line there (`f` then `(1)` is `f(1)`, `f` then `` `x` `` is a tagged
  template), while Aktion ends the statement at the line break and parses two
  statements, so the call, index or tag is silently not made. The warning is
  reported by `getDiagnostics` / `getLintWarnings` and therefore by
  `tools/validate-aktion*.mjs`; how the text parses is unchanged. A `;` at the
  end of the previous line silences it.

### Documentation: What Is and Is Not Valid JavaScript, Link Order, Set-Once State

- Corrected the claim that every Aktion program is valid JavaScript, and the
  description of Aktion as a strict subset of JavaScript. A plain `.aktion` file
  can be written to parse as JavaScript, but nothing enforces it; `.aktion.js`
  and `.aktion.ts` modules are real JavaScript and TypeScript.
- Documented link order: modules link depth-first in the order their `import`
  statements are written, the same order ES modules evaluate in, so a tool that
  reorders imports changes the order top-level statements run in.
- Documented that a `$x = …` directly in a `function` declaration's body is
  set-once while the UI renders and an ordinary write from a handler. Nested in
  an `if` or loop, or directly in an arrow or function expression, it is always
  an ordinary write, with a single `console.warn` as the only signal. Only a
  PascalCase component gets its own copy per instance and is memoized between
  renders, and an existing top-level atom of that name wins.
- Documented the two supported ways to write shared state from several modules
  (an exported `let` atom with an exported setter action, and an exported
  `$store` written by property), and that writing an imported `$` atom directly
  works but is flagged by `no-import-assign`.
- Reworded the notes that said first-letter case "does not decide component
  versus action". The parser does classify a PascalCase declaration as a
  component and a lowercase one as an action, but either kind renders in a
  render position and runs from an event handler, so case does not decide whether
  a function renders or can be used as an action. It does decide per-instance
  state and memoization.

### The "State Write During Render" Warning Describes the Real Cause

- The warning printed when a reactive write runs while the UI renders blamed a
  `$name = …` at the top of a lowercase function and said a PascalCase
  component was needed for set-once state. It now says what actually happens: a
  `$name = …` directly in a `function` declaration's body is set-once while
  rendering, only a PascalCase component gets its own copy per instance, and the
  warning fires for the same write nested in an `if` or loop, directly in an
  arrow or function expression, or as a compound write such as `$name++`. The
  Troubleshooting, Error handling and Reactivity pages say the same.

### System Prompts No Longer Say Every Program Is Valid JavaScript

- The full and chat system prompts told the model that Aktion is a strict subset
  of JavaScript, and the full one that every program is valid JavaScript. Aktion
  accepts programs JavaScript rejects and rejects some JavaScript, so the prompts
  now say it is a declarative language in JavaScript syntax, and the full prompt
  lists four constructs that are errors: classes, block statements, async arrow
  functions and tagged templates.
- The full prompt also no longer says that function name case is not
  significant: case does not decide whether a function renders, but only a
  PascalCase component gets per-instance state and memoized re-rendering.
- The chat prompt no longer says that `Card` and `card` are equivalent. They are
  not: `card(...)` is a plain call to a user function and does not resolve the
  built-in, so the program renders a loading skeleton that never resolves. Both
  prompts now say that names are case-sensitive, and the chat prompt says to
  write components in PascalCase.

## 2026-10-05

### Precise TypeScript Types for Every Component and Built-in

- Every component prop in `aktion-runtime/dsl` now has its exact type. Event
  callbacks are typed with the arguments the component really passes
  (`Input`'s `onChange` receives the string value, `Button`'s `onClick`
  receives nothing), return `unknown` so async handlers type-check, and
  accept `null` (`onClick: $editing ? save : null`). Object props have named
  shapes such as `DataGridColumn`, and enum props keep their exported
  literal-union aliases (`ButtonVariant`, …).
- Components that hand your own data back to you are now generic and infer it
  from the call: the item type of `VirtualList`, `ActivityLog` or
  `CalendarView` reaches their callbacks, `Col(values, { render })` sees each
  value's type, and `Draggable` and `Mount` carry their payload and instance
  types.
- New `Dom*` types (`DomEvent`, `DomKeyboardEvent`, `DomMouseEvent`,
  `DomElement`, `DomFile`, …) describe the DOM values a callback receives.
  With the DOM lib loaded they are its own `KeyboardEvent`, `HTMLElement`, …;
  without it they are the subset Aktion guarantees, so the no-DOM flavour
  keeps working.
- `sx` is typed key by key from the runtime's own tables: every supported key
  and its tokens, breakpoint maps where they work, and the `hover` / `focus` /
  `states` channels. Unknown keys such as `_hover`, and values the runtime
  drops (for example `shadow: "xl"`), are now type errors.
- `animate` is typed as a preset name, `"none"`, or `{ preset, duration,
  delay, repeat }`. `role` takes the allow-listed ARIA roles, `className` /
  `class` accept an array, `style` is a CSS string, and the new
  `AktionIconName` type (with an augmentable `AktionIconRegistry`) types icon
  names.
- `$theme({...})` is typed per token group, so only real token names are
  accepted in `colors`, `radius`, `font`, `spacing`, `shadows`, `gradients`,
  `zIndex` and `motion`.
- The `$util` helpers are generic (`filter`, `find`, `sort`, `groupBy`,
  `partition`, `pick`, …) and their option objects are typed; `$util.rules`
  validators are `Validator<T>`, `$util.rules.validate` / `validateAll` are
  generic, and `$form({ rules })` checks each field's validators against that
  field's value.
- `$toast`, `$head`, `$http` / `$query` / `$mutation` (including `fetch`
  options and a typed `.error`), `$socket`, `$sse`, `$dom`, `$storage`,
  `$router`, `$i18n` and the HTTP interceptors now have precise types. The new
  `RouteParamsOf<"/users/:id">` helper types a route's `params`.
- Icon props are typed `AktionIconName`, `optional` is `boolean | string` on
  every form field, `slots` values are `unknown`, and a new
  `ComponentOptions` type types the `key` option of your own `.aktion.ts`
  components. An empty list passed to `ActivityLog`, `CalendarView`,
  `Calendar`, `Gallery` and similar components no longer types the item
  callback as `never`.
- Built-in callbacks whose result is ignored (`onDone`, `onMessage`, the
  `$effect` body, timers, …) may return a Promise, so typescript-eslint's
  `no-misused-promises` no longer reports `onDone = () => $todos.refetch()`.
  `$util.count` / `sum` / `avg` / `min` / `max` / `join` accept untyped data,
  and `$util.pick` / `$util.omit` accept data that may not be loaded yet.
- The generator now refuses to produce untyped surface: generation fails when
  a callback prop has no signature, when a curated type mentions a name the
  declarations do not define (or a DOM type), or when a derived union drifts
  from the runtime table it comes from. A new test checks every component's
  callback signature against the arguments its renderer actually passes.
- **Breaking:** `.aktion.ts` code that type-checked before is now rejected
  where the runtime ignored or mishandled the value — for example a misspelt
  `sx` key, `$util.match(text, /re/)`, `$toast.success(msg, { tone })`,
  `$head({ link: [{ rel: "stylesheet", href }] })` or a callback that expects
  arguments the component never passes. An infinite `$query` bag no longer
  declares `onDone`, which the runtime never calls. Runtime behaviour is
  unchanged.

### TypeScript and JavaScript Modules Behave Like JavaScript

- Fixed `.aktion.js` and `.aktion.ts` modules failing to compile with an
  internal error whenever they contained a `/* … */` or JSDoc comment.
- **Breaking:** In `.aktion.js` / `.aktion.ts` modules, a call to a component
  declared in a `.aktion.js` / `.aktion.ts` module now binds its arguments as
  JavaScript and TypeScript do: an object literal such as
  `KVRow({ key: "a", value: "1" })` is the parameter's value instead of being
  read as named props. `key:` on a trailing `{ key }` object still sets the
  instance identity. Calls to `.aktion` components, and calls written in
  `.aktion`, keep named props.
- Rest parameters on components now work: `function Tags(...labels)` receives
  every remaining argument as an array, in all three module languages.
- Destructuring now follows JavaScript: array patterns read any iterable,
  object patterns read arrays and strings (`const { length } = list`), and a
  default can use the bindings before it (`{ a, b = a + 1 }`). Patterns can
  no longer read `constructor`, `__proto__` or `prototype`.
- Named function expressions (`const f = function fact(n) { … fact(n - 1) }`)
  can now call themselves.
- Changing a module-level binding in place at the top level (`xs.push(2)`,
  `cfg.mode = "dark"`) is now error E107: Aktion rebuilds module-level
  bindings on every render, so the change was silently lost. `$store`,
  `$form` and `$query` handles, whose changes do persist, are not reported.
- New error E127: `$router(…)` route arms must be an object literal written
  at the call; a variable, a spread or a computed path used to be ignored
  silently. Block statements, including `case 2: { … }`, now get a single
  E113 instead of a cascade of parse errors.
- `.aktion.ts` and `.aktion.js` modules can now import `params`, `route`,
  `outlet`, `cleanup` and the timer functions from `aktion-runtime/dsl`
  (this used to be error E112), so TypeScript and Aktion both accept code that
  uses them.
- Errors inside template-literal interpolations are now reported at their
  position instead of rendering an empty string; diagnostics on generic hook
  calls (`$state<number>(0)`) point at the `$`; and
  `import { type Todo } from "./types.ts"` gets an error that explains the
  cause and suggests `import type`.

### Compiled Programs and Server Rendering

- `renderToString`, `renderToStaticMarkup` and `renderToTextTree` accept a
  compiled program (`renderToString(app)`) and render its AST directly.
- A compiled program's `source` now means what the program means when parsed
  again: parentheses, `typeof`, negative numbers, computed keys, template
  escapes, named function expressions and the JavaScript-style argument
  binding of `.aktion.ts` / `.aktion.js` components all survive printing.
  Before, for example, `(a + b) * c` printed as `a + b * c`.
- `formatProgram` now formats 164 of the 166 example programs it used to
  skip, and it no longer silently drops a comment written between object
  properties or array elements — it leaves such a file unformatted and warns.

### Declarations, Templates and the Vite Plugin

- Fixed `import app from "./app.aktion"` being typed `any` under
  `aktion-runtime/aktion-modules`.
- Generated `.d.aktion.ts` declarations now carry real types: parameters are
  typed from their literal defaults, each component gets a typed named-props
  overload (with `key` and named slots), hooks get arity checks, and atoms
  are typed from their initializers. They no longer declare a name twice, and
  they also cover the modules of `alias` targets (including
  `aktion.config.json`).
- **Breaking:** TypeScript code that calls into `.aktion` modules is checked
  more strictly: too many arguments to a hook, or a parameter given a value of
  a different kind than its literal default, is now a type error.
- Host code that imports a named export of an Aktion module now gets an
  explanation instead of `undefined`; only the default export, the compiled
  program, reaches host code.
- Importing an Aktion module with `?raw`, `?url`, `?inline` or `?worker` now
  behaves as it does for any other file, and importing `./x.aktion.js` when
  only `x.aktion.ts` exists suggests the right file.
- Vitest can now automock an Aktion module (`vi.mock("./x.aktion")`), the
  dev server's stand-ins cover exports declared after a multi-line TypeScript
  type, and the `dts` option resolves a relative `alias` target the same way
  the build does.
- The `--lang ts` template's `typecheck` script runs `aktion-dts` first, so it
  passes on a clean checkout, and the JavaScript template no longer suggests a
  `checkJs` setting its own modules fail.

### Linting and Editor Support

- Added the `aktion/router-literal` ESLint rule, enabled by
  `aktionTypeScriptConfig`: a `$router(…)` table and each layout arm's
  `routes` must be an object literal without spreads or computed paths.
- `aktion/props-literal` no longer misreports positional arguments in calls
  that match no overload (common in untyped `.aktion.js` modules), and now
  also flags an object literal that Aktion reads as the props bag although
  TypeScript matched it to a positional parameter — including a lone
  argument such as `JsonTree({ id: 1, name: "x" })`, whose data is lost.
- Both ESLint presets now turn off `unicorn/prefer-switch`, whose autofix
  produced `case` bodies Aktion cannot parse, and
  `unicorn/no-top-level-assignment-in-function`, which reported every action
  that assigns a module-level atom.
- Go-to-definition into an imported `.aktion.ts` or `.aktion.js` module now
  lands on the exported declaration.

### Component Fixes

- Fixed CSS injection through `RichTextEditor` / `CodeEditor` `minHeight` and
  `maxHeight` and through a chart `Series` `color`: those values now go
  through the same sanitisers as every other style prop.
- Fixed the legacy size spellings (`s`, `m`, `l`, `small`, `normal`, `large`)
  silently rendering the default size on many components (Button, Avatar,
  Icon, Modal, Heading, Box `radius`, Gauge and more): they now render exactly
  like `sm` / `md` / `lg`.
- A plain number given to a CSS length prop (`maxHeight: 400`, `width: 240`,
  `sx: { p: 8 }`) now means pixels, as in React. It used to be written without
  a unit, so the browser ignored it.
- Fixed `optional: false` printing "false" as a field's "(optional)" marker,
  and the object form of `Input(validations:)`, where `{ required: false }`
  used to turn `required` on.
- Fixed `onChange` on `TimePicker`, `DateTimePicker`, `RichTextEditor`,
  `CodeEditor` and `ColorPicker` going stale after a re-render.
- Fixed `CountdownTimer` ignoring a changed `to` and firing `onEnd` at once
  for a target that was still loading, `RelativeTime` reverting a changed
  `value`, and `DataGrid` drawing one column's data twice when two `Col`s
  share a header.
- **Breaking:** `ActivityLog`'s `onItemClick` and `CalendarView`'s
  `onEventClick` now receive the object you passed in, with every field
  intact; `ButtonGroup(ariaLabelledBy:)` is now rendered as `aria-labelledby`
  and takes element ids; `ComparisonTable(ariaLabel:)` no longer shows a
  caption; `Col(pinned:)` takes `"left"` or `"none"`; `SegmentedControl`
  writes numeric option values back as numbers; and `TagInput`'s `onFocus`
  receives the committed tag list.
- Form fields now submit under their `name` from the real control: a named
  `PinInput` submits its full code and `MentionInput` its text, and composite
  fields no longer put a stray `name` on their wrapper. **Breaking:** inside a
  form, `TagInput` submits one entry per tag under its `name` (read them with
  `FormData.getAll`) instead of the half-typed draft.
- A `MultiSelect` inside a disabled `InputGroup` can no longer be focused,
  opened or edited, and a disabled `MultiSelect`'s chips can no longer be
  removed.
- Colours in the slash-alpha form (`rgb(0 0 0 / 50%)`), longer `var()` /
  `color-mix()` values and custom properties with `_` in their name
  (`var(--brand_primary)`) render in chart series, calendar chips and `sx`;
  values that could break out of their CSS declaration are still rejected.
- An unknown theme name now logs a one-time console warning before falling
  back to the light theme.
- A top-level `$save.onDone = …` on a `$mutation` or `$query` atom now runs,
  including after a dependency change rebuilds the atom; it used to be
  silently lost.
- With the default hash router, a route followed by an inner fragment
  (`#/about#team`) now matches `/about` instead of rendering the fallback, and
  `$util.url.hash` returns that fragment (in history mode it reads
  `location.hash`, even without a query string).
- Many smaller fixes so components do what their docs say — among them
  `Mount` runs `update` when `setup` returned nothing, `VideoPlayer` reports a
  failing `sources` list and keeps its fallback across re-renders,
  `Breadcrumb` calls `onItemClick` for node crumbs before navigating,
  `SignaturePad`'s form field follows `onChange`, `DataGrid` column widths are
  right inside zoomed containers, `QueryBuilder` calls `onChange` when `value`
  is bound, `Steps` and `Tabs` skip `null` items, and `FileUpload`'s
  `onSelect` always receives an array.

## [0.9.0](https://github.com/asfand-dev/aktion/compare/v0.8.0...v0.9.0) (2026-10-04)


### Features

* **formatter:** keep let/const/var and refuse to change the program ([#24](https://github.com/asfand-dev/aktion/issues/24)) ([6f0b49e](https://github.com/asfand-dev/aktion/commit/6f0b49e3c3fb9992210407412c8480b9dcfa5712))
* **parser:** require a statement boundary and report unknown characters ([#25](https://github.com/asfand-dev/aktion/issues/25)) ([f37bfad](https://github.com/asfand-dev/aktion/commit/f37bfad09f323622cec3bcb763a694268af99f39))
* **showcase:** introduce component showcase page and automated screenshot capture ([#27](https://github.com/asfand-dev/aktion/issues/27)) ([5accf0b](https://github.com/asfand-dev/aktion/commit/5accf0b917a4bd8bc7ef7d6a8a335b0166a8c3ce))
* write Aktion modules in TypeScript and JavaScript ([#28](https://github.com/asfand-dev/aktion/issues/28)) ([4ac7d8b](https://github.com/asfand-dev/aktion/commit/4ac7d8b72171725adfaf6ccf6e6e4c40b59e22d9))


### Bug Fixes

* **data-grid:** let the columnMenuAnchor element close its own panel ([#29](https://github.com/asfand-dev/aktion/issues/29)) ([da52aa3](https://github.com/asfand-dev/aktion/commit/da52aa39cb2a6677914f313849abca4013b642e1))

## 2026-10-04

### Security: Crafted Import Paths Can No Longer Stall the Compiler

- Fixed a denial-of-service weakness (reported by CodeQL code scanning) in the
  error shown when a program imports a native file such as `./utils.ts`. An
  import path with a very long run of `#` characters could keep the compiler
  busy for several seconds while it worked out the file name for the message;
  the name is now found in a single pass.

## 2026-10-02

### Component Showcase Page

- Added a component showcase (`showcase.html` on the docs site) that renders
  all 282 built-in components on one page, grouped like the component
  catalogue and filled with realistic sample content instead of placeholder
  text. A theme picker in its header switches between all eleven themes, and
  the page is listed in the docs sidebar under Resources.
- Pull requests now get full-page screenshots of the showcase (desktop light,
  desktop dark and mobile) in a single comment that updates on every push, so
  a change to any component shows up in review.
## 2026-10-03

### DataGrid: A Toolbar Button Can Close the Column Panel It Opened

- Fixed the column-settings panel not closing when the button that opened it
  was pressed a second time. With `columnMenuButton: false`, a
  `columnMenuAnchor` and a bound `columnMenuOpen`, pressing the anchor counted
  as a click outside the panel: the grid closed it on `mousedown`, and the
  button's own `click` then toggled it straight back open, so the button could
  only ever open the panel. When `columnMenuButton` is `false`, a press on the
  element named by `columnMenuAnchor`, or anything inside it, is no longer
  treated as an outside click. With the built-in button shown the anchor is
  only a placement hint, so nothing changes there. Any other press outside the
  panel still closes it.

### Write Aktion Modules in TypeScript and JavaScript

- Aktion modules can now be written in TypeScript (`store.aktion.ts`) or
  JavaScript (`store.aktion.js`) as well as in the DSL. The three kinds import
  each other freely and share `$state`, so a typed store can feed `.aktion`
  components. The `.aktion` in the name is what makes a file an Aktion module.
- TypeScript types are erased without moving a character (by `ts-blank-space`,
  a new optional peer dependency — `npm i -D ts-blank-space`), so every error,
  coverage hit and DevTools position points at the line and column you wrote.
  Enums, namespaces, parameter properties, `<T>x` casts and decorators are
  reported at their position because they cannot be erased.
- New types-only entry `aktion-runtime/dsl` declares every built-in — the 282
  components (one overload per way a call binds its arguments), the hooks, the
  factories and the namespaces — so `tsc` checks component calls, props and
  enum values. `aktion-runtime/dsl-globals` declares the same names ambiently
  for a tsconfig without the DOM lib. Import built-ins by their own name; the
  linker drops the import.
- An entry can now end with `export default $app(App())`, which gives host code
  a typed `import app from "./app.aktion.ts"`.
- The Vite plugin compiles `.aktion.ts` and `.aktion.js` ids, keeps Vite's own
  TypeScript transform and dependency scanner away from them, and watches every
  dependency for HMR. New options: `typescript` (plug in another type eraser,
  or `false` to refuse `.aktion.ts`), `devtools` (ship each module's original
  text — on by default) and `dts`.
- `compileAktionFile` / `compileAktionSource` accept `.aktion.ts` entries and
  probes; `compileAktionFileAsync` / `compileAktionSourceAsync` load the
  TypeScript frontend first for Node versions that cannot `require` an ES
  module. The in-browser linker (`linkProject`, `<aktion-app src>`) compiles
  `.aktion` and `.aktion.js`; `.aktion.ts` needs a TypeScript frontend and says
  so instead of reporting garbage parse errors.
- Typed `.aktion` imports: `aktion({ dts: true })`, the new `aktion-dts` bin
  (with `--check` for CI) and `emitAktionDeclarations` write a
  `name.d.aktion.ts` declaration per `.aktion` module, so a `.aktion.ts` module
  can import from a `.aktion` one with types and arity checks.
- `create-aktion --lang ts|js` scaffolds the `empty` and `todos-app` templates
  with TypeScript or JavaScript modules, the recommended tsconfig, and (for
  TypeScript) `ts-blank-space`, a `typecheck` script and the `dts` option.
- `aktion-runtime/eslint` gains `aktionTypeScriptConfig` for `*.aktion.ts` /
  `*.aktion.js` files: it turns off the rules whose autofixes break Aktion code
  and adds the type-aware `aktion/props-literal` rule, which flags a props bag
  passed in a variable (`Button("Go", opts)` binds `opts` to `onClick`).
- DevTools shows the files you wrote, with their own line numbers, for programs
  built by the Vite plugin, and prop records name a component's parameters as
  you wrote them. Coverage reports land on the `.aktion.ts` file and its lines.
- The validators (`tools/validate-aktion.mjs`, `tools/validate-aktion-app.mjs`),
  the VS Code extension and the language server understand `.aktion.ts` and
  `.aktion.js` modules, including go-to-definition into them.
- The plugin now supports Vite 5, 6, 7 and 8, and CI runs its build, dev,
  dependency-scan and HMR checks on every major.

### JavaScript Semantics, Checked

Aktion runs TypeScript and JavaScript under its own rules, so `.aktion.ts` and
`.aktion.js` modules (never `.aktion` files) go through a new checking layer:

- Rewritten so they mean what JavaScript means: every local variable gets its
  own name (a block's `let` stays in its block, a local no longer overwrites a
  module binding, a helper reads the module's variable rather than its caller's,
  a parameter wins over a top-level function of the same name); a function
  declared inside another becomes a `const` function at the same place, so a
  later `onClick` can still call it; a function body without `return` returns
  `undefined`; a module-level `const Card = (…) => …` is a component.
- Rejected with a stable code and a message that says what to write instead,
  at the exact line: `await` and `async` (E101, E102), `this`/`arguments`
  (E103), `var` (E104), a local reassigned after a closure captured it (E105),
  a closure using a local declared after it (E106), changing a module-level
  binding after it was built (E107), in-place changes of a `$` data atom such
  as `$todos.push(t)` — also across modules (E108), per-instance state or hooks
  outside the top of a component body (E109, E110), a capitalised function used
  as a value (E111), names the runtime owns (E112, E115), block statements
  (E113), a derived atom that is also assigned (E114), spreads in a built-in's
  props (E117), a misplaced `$app` (E118), `$effect` arguments Aktion ignores
  (E119–E121), aliased or shadowed `aktion-runtime/dsl` imports (E122, E123 —
  also in `.aktion`), destructuring a `$store`/`$form` handle (E124),
  assignment to an undeclared name (E125) and components or hooks declared
  inside functions (E126).
- Warned about: a module-level value from `Date.now()`, `Math.random()`,
  `crypto` or `fetch`, recomputed on every render (W201), and a state-writing
  function called while rendering (W202). `strict: true` makes them errors.

### Breaking: Module Resolution and the Vite Plugin

- **Breaking:** an Aktion module can no longer import native code
  (`./utils.ts`, `./helpers.js`, `.json`, `.css`, `.wasm`). The import is
  refused with a message naming the file to rename; it used to be parsed as
  Aktion, which reported garbage errors for TypeScript and silently linked a
  JavaScript file that happened to fit. An entry with a JavaScript extension
  still links, with a warning.
- **Breaking:** the resolver's default `extensions` now also try `.aktion.ts`,
  `.aktion.js`, `/index.aktion.ts` and `/index.aktion.js`. A project that pins
  `extensions` (plugin option or `aktion.config.json`) replaces the whole list
  and must add them itself.
- **Breaking:** a module that has a sibling with the same name in another
  language (`store.aktion` next to `store.aktion.ts`) is refused, because
  TypeScript and Vite resolve `./store.aktion` to different files. The names
  `.aktion.tsx` / `.aktion.jsx` are reserved for a future JSX frontend.
- **Breaking for tools that call plugin hooks directly:** `transform` is now an
  object hook (`{ filter, handler }`) whose handler is async, and `buildStart`
  loads the TypeScript frontend. Vite and Rollup already call hooks this way.
- A compiled program's `source` is now the whole linked program (it used to be
  only the entry's text), and compiled programs carry each module's original
  text as `sourcesContent`. `renderToString(compiled.source)` therefore renders
  every imported module. Linker diagnostics carry the module `path` and a
  stable `code`, and the plugin points build errors at the file that has the
  problem.

### Evaluator: Closer to JavaScript

- `return` inside an `$effect` body now ends the body at any depth, without
  being logged as a failure; a `return` at the top of the body used to be
  ignored and the rest still ran.
- `o.p++`, `++o.p`, `a[i]++` and `--` on plain objects and arrays now update the
  value (they were silent no-ops that evaluated to `null`), and increments of
  `$store` fields and `$http` resources are reactive writes.
- `||=`, `&&=` and `??=` short-circuit like JavaScript: when the target decides,
  the right-hand side is not evaluated and nothing is written.
- Spread accepts any iterable in array literals, calls and `new`:
  `[...new Set([1, 2])]` is `[1, 2]` (it was `[]`), and a string spreads into
  its characters in call arguments.
- `$arr.length = n` on an array atom truncates or extends the array like
  JavaScript, instead of replacing the atom with `{ length: n }`.

### Parser: More JavaScript Parses

- Now accepted: `let x` without an initializer, several declarators
  (`let a = 1, b = 2`), method shorthand (`{ save(item) { … } }`), quoted,
  reserved and numeric keys in destructuring (`const { "a-b": x } = o`),
  `export default $app(…)`, a line break after `=` or a compound operator, line
  breaks anywhere inside parentheses (including `if (` and `for (` heads),
  brackets and object literals, a trailing comma in arrow parameters, empty
  `for (;;)` parts, and an interpolation spanning lines in a template literal
  (which used to render as an empty string).
- Constructs that stay unsupported — default and namespace imports, `async`
  arrows, generators, labels, the comma operator, chained assignment,
  destructuring assignment, getters and setters, a destructured `catch`
  parameter — get a message that says what to write instead.
- **Breaking:** the declaration in a classic `for (let i = 0; …)` head must be
  followed by `;` (a newline or nothing was accepted before), and `(a,)` is an
  error.
- The formatter prints the new forms, and parameters written as patterns
  (`function Card(label, { icon } = {})`), which it used to mangle.

### Fixes

- A compiled program now survives being moved in the DOM: re-attaching an
  `<aktion-app>` used to re-parse only the entry's text, so imported components
  turned into "Loading" placeholders and per-instance state was shared between
  instances.
- Importing from the entry module (a cycle back to it) now shares the entry's
  bindings; an imported `$atom` used to silently split into a second, unbound
  copy.
- A top-level shorthand destructuring in an imported module
  (`const { title } = data`) reads its property again.
- A function the linker renamed keeps its kind when the linked program is
  printed and parsed again, so imported components stay components.
- The Vite plugin and compile helpers no longer refuse imports under a project
  root reached through a symlink (macOS `/var` → `/private/var`, symlinked
  workspaces).
- The `$http` / `$query` / `$mutation` / `$sse` reference catalogues list the
  members the runtime actually has (`state`, `page`, `reset`, `onMessage`), and
  say that `data` and `error` start as `undefined`.
- `<aktion-app src="…">` now fires its `error` event for a program's link
  diagnostics too (an unresolved import, a rule of an `.aktion.js` module), not
  only for parse errors; the error banner already showed them.

## 2026-10-01

### Parser: Statements Must Be Separated, Unknown Characters Are Errors

- **Breaking:** two statements on one line now need a `;` between them. Input
  that used to be accepted as two unrelated statements is now a parse error
  that points at the exact spot: `a = 1 b = 2`, `class Foo {}`, `` tag`x` ``,
  `x as T`, `x satisfies T`, `interface A {}`, `type A = …`, `yield 1`, `1n`
  and `a$b`. Statements that end in a `}` block (`function`, `if`, `for`,
  `while`, `switch`, `try`) can still be followed by another statement on the
  same line, and newlines still end statements as before.
- **Breaking:** a character Aktion has no use for (`@`, `#`, a backslash outside
  a string, a non-ASCII letter in a name, an emoji) is now reported as
  `Unexpected character '…'` instead of being silently dropped, so
  `o.#secret` no longer quietly becomes `o.secret`. Non-breaking spaces and
  byte-order marks count as whitespace.
- **Breaking:** an unterminated string or template literal is now an error. A
  quoted string cut off by the end of its line is always an error. A string or
  template literal still open at the very end of the text is an error too,
  except while the text is still arriving: `<aktion-app>` accepts it when the
  `streaming` attribute is set and for anything fed through `appendChunk` (until
  `setResponse(...)` or clearing `streaming`), and
  `parse(source, { streaming: true })` does the same, so partial responses keep
  rendering as they arrive. The finished text is parsed again only if a literal
  was left open, so ending a stream does not re-run effects or refire requests.
- **Breaking for tooling:** `tokenize()` can now return tokens of the new type
  `"Error"` (an unknown character or an unterminated literal), so an exhaustive
  `switch` over `Token["type"]` needs a case for it. `Program` gains an optional
  `openLiteral` flag, and `Token` an optional `open` flag, for the lenient case.
- Closer to JavaScript: a `do … while (c)` may be followed by a statement on the
  same line, a block comment that spans lines counts as a line break, and U+2028
  / U+2029 end a statement.
- JavaScript-only constructs get a message that says what to do instead:
  `class` (use plain objects and functions), tagged templates (call the
  function with the string), TypeScript `as` / `satisfies` / `interface` /
  `type` / `enum` (Aktion has no static types), `yield`, BigInt literals,
  decorators and private fields. Curly quotes suggest straight ones, and an
  invisible character is reported by its code point (for example `U+200B`).
- Why it matters: an ESLint autofix that produced one of these used to pass
  both the build and the tests while changing what the program did, for
  example `unicorn/prefer-string-raw` turning a string into `` String.raw`…` ``.
  It now fails loudly. Every `.aktion` file in this repository still parses
  with no errors.

### Formatter Keeps `let`, `const` and `var`, and Refuses to Change Meaning

- `formatProgram` and `printProgram` no longer drop the `let` / `const` / `var`
  keyword from declarations. `export let $count = 0` used to come back as
  `export $count = 0`; it now stays as written. Declarations written without a
  keyword are still printed without one.
- A classic `for (let i = 0; i < n; i++)` loop no longer stops the whole file
  from being formatted. The formatter used to print it without its `let`, which
  Aktion cannot read, so it quietly returned the original text untouched.
- `formatProgram` now returns your source unchanged, with a `warnings` entry,
  when its output would not parse or would not be the same program (the printer
  can still drop parentheses). Of this repository's 165 `.aktion` files, 44 that
  used to be rewritten into a different program are now left alone or printed
  correctly.
- The printer no longer adds a `break` to every `switch` case, which turned
  fall-through cases into separate ones.
- Parsed statements carry an optional `declaration` field recording the keyword.
  It has no effect when a program runs and is left out of compiled `.aktion`
  modules, which are byte-for-byte what they were.

## [0.8.0](https://github.com/asfand-dev/aktion/compare/v0.7.0...v0.8.0) (2026-09-29)


### Features

* Overhaul DevTools ([#18](https://github.com/asfand-dev/aktion/issues/18)) ([1263b3f](https://github.com/asfand-dev/aktion/commit/1263b3fcd383d5565829986466a590f8aaa4f085))


### Bug Fixes

* **ci:** revert [#20](https://github.com/asfand-dev/aktion/issues/20), fix release-please previews via a single workflow ([#22](https://github.com/asfand-dev/aktion/issues/22)) ([25d4a76](https://github.com/asfand-dev/aktion/commit/25d4a76f4738dda64badf0c2f15e84e287f7a93f))
* **ci:** unblock release-please preview deploys, restrict them to same-repo PRs ([#20](https://github.com/asfand-dev/aktion/issues/20)) ([96734d1](https://github.com/asfand-dev/aktion/commit/96734d1ef87448f90224b7044ff95dc17f7557a5))
* **formatter:** indent nested multi-line call/array/object args one level deeper ([#17](https://github.com/asfand-dev/aktion/issues/17)) ([20290bb](https://github.com/asfand-dev/aktion/commit/20290bbff836f0571228b4e2e7d1aacedc0c4e93))

## 2026-09-29

### DevTools: Safer Generated Code, Reports, and URL Checks

- The Security section now flags every `data:` URL in the live DOM, not just
  `data:text/html`. Only media loaded by a media element, such as an inline
  image, counts as safe; script-capable types such as HTML, SVG, and XML are
  rated high severity, and the rest medium.
- Generated tests, Playwright specs, and "Copy as fetch" snippets now write
  recorded values as literals that cannot break out of a `<script>` or HTML
  comment they are pasted into, with the U+2028 and U+2029 line separators
  escaped. The values themselves are unchanged, and CSS selectors such as
  `ul > li` stay readable.
- Bug reports and the Accessibility and Security Markdown exports put app text
  (URLs, log lines, selectors, state) in code spans and blocks it cannot close,
  so a stray backtick, pipe, or newline no longer breaks the report. Failed
  requests in a bug report are listed as aligned columns in a code block
  instead of a table.
- A form whose `action` is a `data:` or `javascript:` URL is no longer also
  reported as submitting "to another origin" named `null`, and a `mailto:` or
  `ftp:` action is now named by its scheme.

## 2026-09-28

### DevTools 3.0: A Rebuilt Panel, and a QA Workbench

The in-page debugger (`aktion-runtime/devtools`) was rebuilt from the ground up
— a new shell, a new rendering engine, and sixteen sections — so it is as
useful for testing and reviewing an app as it is for debugging one.

- **A new shell.** The panel floats, snaps into a dock when dragged to an edge
  (pushing the page aside so the app stays visible), tears off again, and
  minimises to a draggable launcher that shows the error count. Dark and light
  themes, compact density, and reduced motion are all respected.
- **A live status bar** shows commits, frame rate, INP, requests, JS heap,
  errors and warnings, each one a shortcut to the section that explains it.
- **Sidebar badges now only mean trouble** — failing queries, unmatched routes,
  serious accessibility issues, high-severity security findings, program errors.
- **Accessibility section.** A WCAG 2.2-mapped audit with a Lighthouse-style
  score, findings numbered on the page, a fix and the failing success criteria
  for each, and the nearest passing colour for contrast failures. It adds the
  accessibility tree, landmarks and the heading outline, a keyboard focus walk
  that moves real focus and announces each stop, colour-blindness and
  low-vision simulation, 200% text scaling, and a contrast checker.
- **Security section.** Follows Aktion's trust model: what the program text can
  reach (policy, host globals, dynamic code, escape hatches, endpoints),
  sanitiser escapes in the live DOM, every origin contacted, credentials in
  storage (JWTs decoded), an on-request response-header and CSP check, and
  live CSP violation reports.
- **Testing section.** Record a flow, add assertions by pointing at the page,
  replay it step by step, and export an Aktion test or a Playwright spec.
  Save named scenarios (state, request rules, route) and re-apply them in one
  click; measure DSL coverage; try Testing Library queries; run a seeded chaos
  monkey that fuzzes inputs; emulate slow or flaky networks, RTL, and larger text.
- **Data and Routes sections.** Simulate a query's loading or error state in one
  click, call store methods, and edit browser storage; see every declared route
  with a form for its params, a match tester, and session route coverage.
- **Performance.** A canvas flame chart with zoom and pan, ranked and
  per-component costs, a "why did this render" breakdown per commit, insights,
  and Core Web Vitals (INP with its phases, LCP, CLS, frame rate, long tasks).
  Clicks on the panel itself no longer count toward the app's INP.
- **Timeline, Network, Console, Effects, State, Inspect, Source, and Theme** were
  redesigned: one zoomable timeline for every event; cURL, fetch and HAR export
  plus throttling presets and flaky-network rules; a reactivity graph and a
  preview-in-app mode for time travel; a live-validated source editor with a
  diff and undo; colour pickers and one-click contrast fixes for theme tokens.
- **Sessions.** An exported session can now be imported back into the panel and
  inspected offline, and "Copy a bug report" produces a ready-to-paste Markdown
  report with steps, errors, failed requests, and vitals.
- **The runtime now exports `VERSION`**, and the DevTools protocol is at version 3
  with two additive capabilities: `getReactivityGraph()` and
  `getSecurityProfile()`.
- **Breaking:** the palette's page-wide shortcut is now Shift+Alt+K (Ctrl/Cmd+K
  still works inside the panel), so it no longer collides with apps that bind
  Ctrl/Cmd+K themselves; Shift+Alt+D shows or hides the panel and Shift+Alt+C
  picks an element.
- **Breaking:** the palette is now a view function, so the `PaletteController`,
  `buildPalette`, `PaletteState`, `PaletteActions` and `PaletteHandlers` exports
  were removed; `fuzzyScore` and `rankCommands` remain.
- Fixed object keys never being highlighted in the Source view, and "Copy as
  cURL" putting every flag and its value on separate lines.

## [0.7.0](https://github.com/asfand-dev/aktion/compare/v0.6.8...v0.7.0) (2026-09-25)


### Features

* **ci:** automated releases via release-please + npm publish ([#11](https://github.com/asfand-dev/aktion/issues/11)) ([c042b05](https://github.com/asfand-dev/aktion/commit/c042b05cc8f42bc22030d3ffe54c60912fc9604f))
* **ci:** deploy PR previews for fork PRs too, via a trusted workflow_run split ([b506b87](https://github.com/asfand-dev/aktion/commit/b506b874b58a62660c8ade7a1f0f71b3dab82130))
* **eslint:** add aktion-runtime/eslint processor for real ESLint linting of .aktion files ([#15](https://github.com/asfand-dev/aktion/issues/15)) ([e5c775f](https://github.com/asfand-dev/aktion/commit/e5c775f4ba3d145fea3790af2f2aa783fe519c90))
* **formatter:** configurable indentation + fix 3 idempotency bugs ([1493654](https://github.com/asfand-dev/aktion/commit/14936541dd9426f393849c2685eaa90a1b960c9c))
* **formatter:** make pretty-printer indentation configurable ([ce42903](https://github.com/asfand-dev/aktion/commit/ce429036456eaae76b2d6c514a5ae88a3208056d))
* **formatter:** make quote style, trailing commas and object curly spacing configurable ([#12](https://github.com/asfand-dev/aktion/issues/12)) ([743b68c](https://github.com/asfand-dev/aktion/commit/743b68cba1af6491e0b4492e14c3f423d1b3930a))
* **formatter:** preserve comments through formatProgram ([#13](https://github.com/asfand-dev/aktion/issues/13)) ([0cc1de4](https://github.com/asfand-dev/aktion/commit/0cc1de41c4bf331d8c0d9fcaff6863babf205c2c))


### Bug Fixes

* await grouping, exactly-one-PR guard, stale-run guard; remove the temporary same-repo fallback ([b13183e](https://github.com/asfand-dev/aktion/commit/b13183eeea53eddd03b0f9f2933088cb6c1cd69f))
* **ci:** derive deploy identity from the GitHub API, not an untrusted artifact; restore a temporary same-repo fallback ([02b0d3e](https://github.com/asfand-dev/aktion/commit/02b0d3eb4bc21e3ca3f3221202920dcf7228879e))
* **formatter:** repair three round-trip/idempotency bugs ([c866681](https://github.com/asfand-dev/aktion/commit/c8666813718df3bb99f0888e14961265d14ff1c0))
* **formatter:** validate indentWidth, fix changelog date, narrow idempotency doc claim ([c280f87](https://github.com/asfand-dev/aktion/commit/c280f8741365f5f4837024cea317bae6bc92a414))
* **release:** keep the VS Code extension version in lockstep automatically ([#16](https://github.com/asfand-dev/aktion/issues/16)) ([d5087b6](https://github.com/asfand-dev/aktion/commit/d5087b673ac957d4f54b6d77518d8c71c6d2cfd9))

## 2026-09-25

### VS Code Extension Version Now Stays In Lockstep Automatically

- `release-please-config.json` gained two `extra-files` entries so every
  future release automatically updates `editors/vscode/package.json`'s own
  `version` and its `aktion-runtime` devDependency to match — previously only
  the root package was release-please-managed, so every release silently
  left the extension's version stale until someone noticed the "extension
  version tracks the runtime version exactly" test fail and fixed it by hand.
  The devDependency is now an exact pin (`"0.7.0"`, not `"^0.7.0"`) rather
  than a caret range, since the whole point is "built against precisely this
  version" — a caret range would let `npm install` silently resolve a newer
  runtime than what the extension's `dist/extension.js` actually bundles.

### Comments Now Survive `formatProgram`

- The formatter used to silently drop every comment: `formatProgram`/
  `printProgram` re-serialize the AST from scratch, and comments were never
  part of the AST, so running a program through the formatter (or any tool
  built on it) erased every comment in the file. `.aktion` files carry
  comments in the overwhelming common case — measured at 162 of 165 real
  example programs in this repo — so this was not an edge case.
- The lexer now optionally collects raw comment text and position alongside
  its tokens, the parser attaches each comment to the nearest enclosing
  statement (or `switch` case) as a `leadingComments`/`trailingComments`/
  `innerComments` array, and the printer re-emits them verbatim in their
  original position, including blank-line-before spacing. This is purely
  additive to the AST — the existing single-point `line`/`column` location
  tracking is unchanged, and every prior consumer that doesn't ask for
  comments sees no difference.
- Verified against the whole real-world corpus, not just the new unit tests:
  a repo-wide sweep round-trips every comment-bearing `.aktion` file through
  `formatProgram` and asserts each comment's raw text survives somewhere in
  the output. 920 of the corpus's 922 real comments across 161 of 162
  comment-bearing files are fully preserved; the one known gap (two
  mid-object-literal comments in `create-aktion/template/dashboard/src/
  store.aktion`) is documented and tracked in that sweep so a future
  regression can't hide behind it.
- Known limitation, unchanged from before this work: a comment placed
  *between* an object literal's properties (rather than before/after the
  whole statement) has no AST slot to attach to yet — this requires
  representing comments at the expression level, not just the statement
  level, and is left for a future pass.

### New `aktion-runtime/eslint` Entry — Lint and Autofix `.aktion` Files With Your Own ESLint

- Added a new subpath, `aktion-runtime/eslint`, that lets any real ESLint
  installation (your own parser, your own rule set) lint and `--fix`
  `.aktion` files directly — no bespoke reimplementation of any rule.
  `.aktion` source is JS/TS-syntax compatible except for one construct (a
  bare top-level `export IDENTIFIER = …` with no declaration keyword); the
  new processor rewrites that one construct into valid JS/TS before handing
  the file to your parser, then maps every reported position — and any
  autofix — back to the original file's coordinates.
- Ships a documented, reusable `aktionRecommendedRules` object (and a
  ready-to-spread `aktionEslint.configs.recommended` flat-config array)
  disabling eight rules that are properties of the Aktion language itself,
  not of any one app: four are genuine grammar incompatibilities where the
  rule's own autofix produces text this grammar cannot parse
  (`object-shorthand`, `unicorn/prefer-export-from`,
  `unicorn/prefer-string-raw`, `unicorn/switch-case-braces`), and four are
  false positives against the DSL's normal, unavoidable idiom (`new-cap`,
  `unicorn/max-nested-calls`,
  `unicorn/no-optional-chaining-on-undeclared-variable`,
  `unicorn/no-top-level-side-effects`). See the README's "ESLint integration"
  section for the full citation of each.
- Verified against this repo's own real `.aktion` corpus (every example under
  `docs/demos/` and `create-aktion/template/`, currently 165 files): the full
  preprocess → lint → `--fix` → postprocess pipeline, run with the shipped
  rule overrides, leaves every file parsing with zero errors. Running the
  same pipeline *without* the overrides reproduces real corruption —
  including one grammar incompatibility (`unicorn/switch-case-braces`) found
  directly by this corpus sweep, not carried over from any other source.
- **Fixed**, same day: `src/eslint/scan.ts`'s bare-export scanner had no
  concept of a `/pattern/flags` regex literal as its own kind of span — it
  only ever recognised strings, templates, and comments, so a regex's raw
  text was walked as ordinary code. Concretely, `export PATTERN = /export
  NAME = 1/` corrupted into `export const PATTERN = /export const NAME = 1/`:
  the literal text `export NAME = ` sitting *inside* the regex pattern was
  matched and rewritten as if it were a second, real bare export. The scan
  now tracks a `regexAllowed` state through its main loop — mirroring
  `src/parser/lexer.ts`'s own `regexAllowedHere` regex-vs-division
  disambiguation token-for-token (identifier/number/string/template/
  boolean/null/regex/closing-bracket all mean "division"; everything else,
  including a reserved keyword, an opening bracket, or a newline, means "a
  regex literal is possible") — and gives a regex its own skip routine
  (`trySkipRegexLiteral`, character-class- and escape-aware, matching
  `scanRegexLiteral` exactly) so a quote character inside a regex character
  class (e.g. `/['"]/ `) can no longer be misread as the start of a phantom
  string literal either. Verified against every real regex-bearing file in
  this repo's own corpus (`docs/demos/mini-apps/news-reader.aktion`,
  `docs/demos/mini-apps/pokedex.aktion`) via `tests/eslint-corpus-sweep.test.ts`,
  plus ten new targeted regression tests in `tests/eslint-scan.test.ts`
  covering the exact reported corruption, the character-class case,
  resuming correctly after a regex on the next line, and division not being
  misdetected as a regex-open (plain, after a hex literal, after a
  decimal-exponent literal, and right after a value on the same line).

## 2026-09-19

### Configurable Formatter Indentation

- `formatProgram`/`printProgram` (the `aktion-runtime/language` pretty-printer)
  now accept an optional second `FormatOptions` argument: `indentStyle`
  (`"space"`, the default, or `"tab"`) and `indentWidth` (spaces per level,
  default `2`, ignored for `"tab"`). Calling either function with no options
  produces byte-identical output to before — every existing consumer is
  unaffected.

### Three Round-Trip Bugs In The Pretty-Printer

- Fixed a formatter idempotency bug: a plain assignment whose target is a
  computed member expression (`next[field] = value`) isn't a top-level
  `Assignment` node — the parser desugars it into an internal `__rui_assign__`
  call, and the same happens for `++`/`--` and a bare-expression arrow-function
  body assignment. The printer used to re-emit these as a literal
  `@__rui_assign__(next[field], value, "=")` call, which isn't valid Aktion
  syntax (the lexer silently drops unrecognised characters, including `@`), so
  re-parsing that text silently turned it into a plain function call and lost
  the assignment. The printer now re-emits the original operator syntax
  instead, which round-trips correctly.
- Fixed two further round-trip bugs found while sweeping every example program
  in the repo for the same class of issue: a string literal containing a raw
  newline, tab, or carriage-return character (e.g. from a source `"\n"`
  escape) printed the raw control character back into the double-quoted
  output instead of re-escaping it, corrupting everything the parser read
  afterwards; and a `switch` `case`/`default` arm whose body already ended
  with `break` (because a previous format pass added one) had a second
  `break` appended on top, growing by one on every subsequent format.

### Two More Formatter Fixes

- `FormatOptions.indentWidth` now rejects a negative, infinite, `NaN`, or
  fractional value with a clear error instead of letting it reach
  `String.repeat` (which throws an opaque error for some of those and
  silently produces wrong indentation for others).
- `await` printed its argument without parentheses, so `await (ready ? value
  : fallback)` reprinted as `await ready ? value : fallback` — a different
  program, since that reparses as `(await ready) ? value : fallback` — and
  `await (x => x)` reprinted as unparseable syntax entirely. `await`'s
  argument is now always parenthesized when reprinted.

## 2026-09-10

### Destructive Inline Links, Flippable Dialog Footers, And Headerless Actions Columns

- `ActionLink` gained a `tone` prop. `tone: "critical"` (accepting `danger`/
  `destructive` as synonyms, and `variant` as the usual `tone` alias) colours
  the link with the same text-safe danger token `Text(tone: "danger")` and
  `Pill(tone: "critical")` already use, for a destructive row/list action
  ("✕ Remove from group") too light for a full button. Every built-in theme
  that styles `.rui-action-link` (base and `vision`) draws it in red at a
  WCAG-AA-passing contrast; the default tone is unchanged.
- `ConfirmDialog` gained `confirmFirst` (default `false`). Some design systems
  put the primary action first in a dialog footer; setting it moves Confirm
  before Cancel in the DOM itself — not just visually — so tab order follows
  visual order. Initial focus still lands on Cancel either way, since it is
  the safe default for a destructive dialog, and Escape/Tab behave exactly as
  before.
- The DataGrid column-settings panel now closes on Escape when it was opened
  from an EXTERNAL trigger (`columnMenuButton: false` + `columnMenuAnchor`, the
  documented way to drive it from your own toolbar). Escape was handled only on
  the in-header button — which that shape hides, so it is never focused — and on
  the panel itself, which only sees the key while focus is inside it; opening
  from an outside button leaves focus on that button, so the panel could not be
  dismissed by keyboard at all. For a `role="dialog"` that is a WCAG 2.1.2
  failure. The listener sits at the document alongside the existing
  outside-click dismissal, shares its disposer, and is a no-op while the panel
  is closed; the two focus-scoped handlers stay, since they also stop the key
  from escaping to the page when focus really is inside the panel.
- `Col` gained `headerHidden`, for an actions/kebab-menu column that needs no
  visible header. The column's `header` still names it everywhere that isn't
  the header cell itself — the `<th>`'s accessible name, the DataGrid
  column-settings panel row, and the persistence key — via the existing
  visually-hidden pattern, so a screen-reader user, the settings panel, and
  `persistKey` all keep working. A sortable column with a hidden header keeps
  its sort button working and named.

## 2026-09-08

### NumberInput: Firefox Spinners, Typing, And Steppers That Look Spent

- Firefox no longer draws its own up/down arrows inside a `NumberInput`. The
  field asked for `appearance: none`, which Gecko ignores for a number input, so
  the component's +/- buttons sat beside a second, native pair of controls.
- Typing into a `NumberInput` is no longer corrected mid-keystroke. The value was
  clamped to `min`/`max` on every keypress and written straight back into the
  field, so on a field with `min: 10` showing `100` you could clear it, type `5`,
  and watch it become `10` — and the next digit made it `100` again. A typed
  value is now reported as typed and brought into range when the edit is
  committed: on blur, on Enter, or on a +/- press.
- A re-render no longer respells an edit in progress. `0005` and `1e3` were
  rewritten to `5` and `1000` under the caret, and a `precision: 2` field rounded
  `1.239` before the third decimal could be typed.
- The `+` and `−` buttons now show themselves as spent once the value sits on its
  bound, instead of staying lit and promising headroom that is not there. They
  stay focusable and announced as unavailable, so a keyboard user can still reach
  the state, and pressing one calls the new `onLimit` prop with `"min"` or
  `"max"` — the hook for explaining a floor or a ceiling the field itself cannot
  know the reason for. Use the existing `hint` / `description` / `warning` for
  the explanation itself; nothing new is needed for that.
- A value outside `min`/`max` is now visible while it is being typed, through the
  browser's own out-of-range state.

## 2026-09-05

### Old Dropdown Panels Piled Up Where The Popover API Is Missing

- Fixed a leak in the fallback the positioner uses on engines without the Popover
  API: every time a combobox, menu or tooltip committed a value and re-rendered, the
  panel it had promoted was left behind and a fresh one took its place.

  A panel that cannot use a popover is MOVED into a shared overlay layer instead,
  and moved back when it closes. But a component that re-renders while its panel is
  promoted builds a brand-new panel at the original position — so the promoted node
  is orphaned: nothing points at it any more, nothing ever closes it, and it stays
  in the layer. Counting the panels on a `Combobox` through one open-and-choose:

  | | in the overlay layer | in the component |
  |---|---|---|
  | before opening | 0 | 1 |
  | opened | 1 | 0 |
  | value chosen | 1 | 1 |
  | opened again | 2 | 0 |

  Two symptoms, and the second outlasts the session: the abandoned copies keep the
  original's `id`, so `getElementById` and every `#id` lookup start finding a
  detached, stale panel; and the layer grows without limit for as long as the page
  is open.

  A panel is now dropped when the SAME trigger promotes a different panel out of the
  SAME place — which is a re-render, and only a re-render. One trigger that anchors
  two genuinely different panels (a menu and a tooltip, say) keeps both.

  Nothing changes on any browser with the Popover API, which never moves the node.

### A Floating Panel That Did Not Fit Never Stopped Moving

- Fixed dropdowns, popovers, tooltips and the `DataGrid` column panel jittering for
  as long as they were open, whenever the panel was taller than the space beside
  its trigger.

  The positioner caps a too-tall panel's height and gives it its own scrollbar. It
  measured the panel to decide, but measured it with the PREVIOUS pass's cap still
  applied — so the capped panel now looked short enough, the cap was removed as
  unnecessary, the panel sprang back to full height, and the next pass capped it
  again. Each flip moved the panel by a pixel and re-fired the resize observer that
  triggered the next one.

  Visible as a 1px shimmer. Worse than it looks, though: anything that waits for an
  element to hold still — an end-to-end test's actionability check, a screenshot
  comparison, `scrollIntoView` — waited for ever, so a panel in this state could not
  be clicked shut by an automated test at all.

  A cap you asked for yourself (`maxHeight: 240`) was never affected and still is
  not.

### Two Modules Could Silently Share One Store

- Fixed `$store` and `$form` handing the **same** handle to two different
  modules. Both return one handle per call site, and the call site was
  identified by line and column alone — which is exact for a single file and
  wrong the moment a program is linked, because linking merges every module into
  one program and line 4 then exists once per module. Two modules that each
  opened with `export view = $store({...})` collided: the second silently
  received the first one's state, methods and persisted data, with nothing
  reported. The module a call was authored in is now part of its identity.

  The entry module and single-file programs are unaffected by design — their
  keys, atom names and default `persist` keys are byte-for-byte what they were,
  so nothing an earlier version stored is orphaned.

### A DataGrid Can Finally Be Named Without A Visible Duplicate

- `DataGrid` now takes `ariaLabel`, which `Table` has had since it shipped.

  A grid's accessible name could only come from `caption`, and a `<caption>`
  renders **visibly**. So the ordinary shape — a grid inside a card, under a
  heading that already names it — had two options: add a second, visible copy of
  that heading, or ship with no accessible name at all. Everyone picked the
  second, and an axe sweep reports every one of those tables.

  ```
  Column([
    Text("Network interfaces", {variant: "large-heavy"}),
    DataGrid(columns, {ariaLabel: "Network interfaces"})
  ])
  ```

  The precedence rule is `Table`'s, unchanged: a `<caption>` already names the
  table, so `ariaLabel` applies only when there is no caption and can never
  shadow the name a sighted reader can see.

- **The prop is declared LAST**, and anyone adding another should do the same.
  `DataGrid` resolves its two-way bindings by hard-coded positional slot —
  `sort` is `argMeta[3]`, `selectedIds` `[4]`, `page` `[6]`, `perPage` `[7]`,
  `globalSearch` `[29]` — so a prop inserted ahead of those shifts every one of
  them and silently rebinds `sort` to the caller's `selectedIds` variable.

### `Number.MAX_SAFE_INTEGER` And Every Other Static Constant Now Reads

- Fixed a property read on a FUNCTION answering `undefined`. `Number.MAX_SAFE_INTEGER`,
  `Number.EPSILON`, `Number.POSITIVE_INFINITY`, `Date.UTC`, `Array.isArray` named as a
  value — all of them were empty.

  It failed **silently**, which is what made it expensive. `undefined` is a legal value,
  so nothing threw and nothing logged; only the comparison downstream went wrong:

  ```
  n <= Number.MAX_SAFE_INTEGER   →   n <= undefined   →   false
  ```

  A bounds check written the obvious way therefore rejected every value it was meant to
  accept. It was found exactly that way — a LAN-id field in a cloud console, whose upper
  bound was written `Number.MAX_SAFE_INTEGER`, refused the value `2`.

  What hid it is that `Number.isInteger(2)` worked the whole time: a method **call**
  resolves through a different path that never reached the property reader. So the same
  object appeared to work for its functions and to be empty for its constants.

  Both spellings are fixed — `Number.MAX_SAFE_INTEGER` and `Number["MAX_SAFE_INTEGER"]`.

- The sandbox is unchanged. `constructor`, `prototype` and `__proto__` are still refused
  on a function exactly as they are on an object, so the `(() => {}).constructor("…")`
  route to `Function` that the `"safe"` global policy exists to close stays closed.

### A Read-Only NumberInput Stays Reachable By Keyboard

- `NumberInput` now takes `readOnly`, matching `Input` and `TextArea`.

  The two ways to make a field uneditable are not interchangeable. A `disabled`
  control leaves the tab order entirely; a `readonly` one is still focusable,
  still selectable, and still announced by a screen reader. So a form that locks
  itself while a record is busy — a common shape in a provisioning console — was
  navigable by keyboard for its text fields and a dead zone for its numbers,
  purely because of which component each field happened to use.

  ```
  NumberInput("replica-cores", {value: cores, label: "Cores", readOnly: !editable})
  ```

  The +/- steppers go `disabled` with it rather than `readonly`: `<button>` has no
  such attribute, and a stepper that takes focus and then does nothing is worse
  than one the keyboard skips. The root element also carries `data-readonly` beside
  its existing `data-disabled`, so a theme can tell the two states apart.

### Durations Are Now A Thing The Runtime Understands

- Added `$util.duration` — `parse(value)`, `format(seconds, { style })` and
  `isValid(value)` — plus a matching `$util.rules.duration(bounds?, message?)`
  validator. Everything in the namespace speaks **seconds**, so the two compose
  in both directions and a bound is a plain number.

  A duration is a *length* of time — a cooldown, a TTL, a poll interval, a
  retention window — as opposed to a date, which is a point on a calendar. Every
  API that takes one writes it in one of two grammars, and most accept both:

  ```
  simple     250ms   30s   5m   2h   7d
  ISO-8601   PT30S   PT5M  P1D  P1DT12H
  ```

  Nothing in the platform reads either one. `Date.parse` is for instants, and
  `Intl.DurationFormat` only *formats* — it takes a components object, not a
  string. So every app that had a cooldown field wrote its own parser, and the
  hand-rolled ones tend to accept exactly the grammar their author happened to
  test with.

  ```
  $util.duration.parse("5m")        // 300
  $util.duration.parse("PT1H30M")   // 5400
  $util.duration.format(5400)       // "90m"
  $util.duration.format(5400, {style: "iso"})   // "PT1H30M"
  ```

  `format` picks the largest unit that divides **evenly** and never rounds:
  `5400` is `"90m"` because that is exact, while `5401` stays `"5401s"` rather
  than becoming a lossy `"1.5h"`.

- The validator answers both questions a duration field actually has — *is this
  a duration?* and *is it inside these bounds?* — which is why it is not
  `pattern(...)` plus `range(...)`. A regular expression can tell you `90m` is
  well-formed but not that it exceeds a two-hour ceiling, and a numeric range
  cannot see through the unit at all.

  ```
  $form({
    values: {cooldown: "5m"},
    rules: {
      cooldown: [$util.rules.duration({min: 120, max: 86400}, "2 minutes to 24 hours")]
    },
    onSubmit: (v) => save(v)
  })
  ```

  Bounds are in seconds and apply whatever grammar the operator types in, so
  `2h`, `120m` and `PT2H` are all accepted or all rejected together.

- **The parser is deliberately stricter than ISO-8601 in three places**, and
  each one is a case where being lenient would produce a value the server on the
  other end cannot read:

  - **Years and months are rejected.** A month has no fixed length in seconds,
    so `P1M` cannot be resolved without a calendar. `java.time.Duration.parse`
    refuses them for the same reason.
  - **Weeks are rejected.** `P1W` is unambiguous, but it is a *period*
    designator that `Duration.parse` also refuses — accepting it here would let
    a form submit something its own backend rejects.
  - **A unitless number is rejected.** Spring reads a bare `500` as
    milliseconds; plenty of hand-rolled APIs read it as seconds. The two are
    indistinguishable and differ by a factor of a thousand, so `parse("500")` is
    `null` and the field asks for `500ms` or `500s` instead. (A JavaScript
    *number* is passed straight through as seconds, which is this namespace's
    own unit.)

### Validators For Addresses, Ports And Whole Numbers

- Added seven rules to `$util.rules`: `integer()`, `range(lo, hi)`, `port()`,
  `ipv4()`, `ipv6()`, `ip()` and `cidr()`. Every form that asks for a network
  address or a port used to hand-roll these as a `pattern(...)`, which is how the
  obvious-looking IPv4 regex — the one that happily accepts `999.1.1.1` — keeps
  being reinvented.

  ```
  $form({
    values: {ip: "", port: "", weight: 1},
    rules: {
      ip: [$util.rules.required(), $util.rules.ipv4()],
      port: [$util.rules.required(), $util.rules.port()],
      weight: [$util.rules.integer(), $util.rules.range(1, 256)]
    }
  })
  ```

  The two address parsers are checked against Node's own `net.isIPv4` /
  `isIPv6` over a corpus of valid and malformed addresses, so they accept the
  `::` shorthand, an IPv4-mapped tail (`::ffff:192.168.0.1`) and a link-local
  zone index (`fe80::1%eth0`), and reject the ambiguous leading zeros
  (`010.0.0.1`) that different network stacks read differently. `port()` refuses
  `0`, which means "assign me one" to the kernel and is never what a field naming
  a destination means; `cidr()` refuses a bare address, because `10.0.0.0` and
  `10.0.0.0/8` are not the same thing. As with every other rule, an empty field
  passes — saying "that is not a valid address" about a field nobody has filled
  in yet is `required()`'s job, not theirs.

- `$util.readFile` now appears in the language catalogue, so editors complete and
  document it. It has been implemented and usable since it shipped; only the
  catalogue entry was missing, which made it invisible to autocomplete, hover and
  the generated references.

### Programs Can Now Open A URL — Including One They Have To Fetch First

- Added `$util.openUrl(url, options?)`. `Link(label, {href, external: true})` has
  always covered a destination known at render time; this is the other half — a
  URL an ACTION produced, such as a documentation deep link built from the row
  that was clicked, a signed download, or an invoice. Until now the only route
  was reaching for `window` as a host global, which the `"safe"` global-access
  policy exists to forbid, so any program needing it had to run unrestricted.

  ```
  MenuItem("Open the manual", {onClick: () => $util.openUrl(row.docsUrl)})
  ```

  `options.target` names the context (`"_blank"` by default; a NAME reuses one
  window across clicks). `options.features` is a `{width, height, left, top,
  resizable, scrollbars, menubar, toolbar, location, status}` bag — a
  `window.open` feature string is accepted and re-parsed, so an unrecognised key
  cannot reach the browser either way. `noopener` defaults to on for `_blank` and
  off for a named target, because `noopener` makes the browser ignore the name
  and open a fresh context every time.

- Added `$util.openWindow(options?)` for the case that cannot be written with
  `openUrl` at all: a URL that has to be **fetched** before it can be opened — an
  SSO hand-off, a signed download, an OAuth start URL. Opening from the response
  callback happens long after the click that caused it, and every browser's popup
  blocker stops it. `openWindow` opens a blank context during the click and hands
  back a `{ok, navigate(url), close(), closed}` handle to point somewhere once the
  answer arrives.

  ```
  function openConsole(row) {
    const win = $util.openWindow({name: "console", features: {width: 1024, height: 700}})
    const req = $http({url: `/things/${row.id}/ssourl`})
    req.onDone = () => {
      if (req.error) { win.close(); $toast.error(t("sso_failed")); return }
      if (!win.navigate(req.data.ssoUrl)) { $ssoFallbackUrl = req.data.ssoUrl }
    }
  }
  ```

  `ok: false` means the browser refused — a blocked popup is invisible otherwise,
  and the honest response is to put the URL on screen as a link instead.

- `noopener` and `noreferrer` read the same set of "on" values wherever they are
  written — as a top-level option or as a key inside `features`. Both accept
  `true`, `1`, `"1"`, `"yes"` and `"true"`; everything else is off. (An earlier
  draft tested the option with `=== true`, so `{noopener: "yes"}` read as *false*
  and silently switched the `_blank` default off, while the same `"yes"` inside
  `features` read as true.)
- Both builtins open only `http:`, `https:`, `mailto:` and `tel:`. `javascript:`
  and `vbscript:` execute in the opened context, `data:` and `blob:` let a program
  mint a document and then point a user at it from a trusted origin, and `file:`
  reaches the host filesystem — all five are refused, and the answer is `false`
  rather than an exception. Relative URLs are resolved against the document.
- `openWindow` cannot use `noopener` (it would make `window.open` return nothing,
  and the handle is the entire point), so it clears the child's `opener` while the
  child is still the same-origin `about:blank` it just opened. That is the same
  protection, applied in the one order that keeps the handle.

---

## 2026-09-04

### A Scrolled DataGrid No Longer Throws When Its Row Click Navigates Away

- Fixed an uncaught `TypeError: Cannot read properties of undefined (reading
  'headHeight')` from `DataGrid`. The grid installs an `onscroll` handler on its
  scroll port to keep the scroll arrows, edge fades and header measurement in
  step, and that handler was never removed when the component was disposed. Its
  sibling `ResizeObserver` always was.
- The failing sequence is ordinary product use, not a corner case. Where the
  scroll port is narrower than the table, clicking a cell on the right-hand side
  scrolls the port INTO view first and dispatches the click second — so a grid
  with `onRowClick` navigates, the instance is disposed, and the scroll event
  still in flight reaches a handler whose instance state has gone. Reading
  `useInstanceState("scrollHint")` back then answers `undefined`, and the
  measurement threw into the page.
- Two changes, because the two failure modes are different:
  - `onscroll` is now cleared through `registerDisposer`, which is what closes
    the ordinary path.
  - `syncScrollHint` bails out when its instance-state slot no longer answers.
    `InstanceStateSlot.get()` is typed `(): T`, so nothing in the type system
    flags this read — but a disposed instance really does return `undefined`,
    and a callback already past its guard clause when teardown ran cannot be
    deregistered after the fact. There is no live instance left to publish a
    measurement to, so returning is the correct answer.
- An app cannot work around this: the handler is the component's own, and the
  error surfaces as an uncaught page error rather than something a caller can
  catch. Found by a Playwright suite whose console guard fails on `pageerror`;
  clicking an already-visible cell, or the row's own link, never showed it.

---

### An InputGroup's Leading Slot Now Takes A Node, Not Only An Icon Name

- `InputGroup` has always had a leading slot, but it only accepted a Font
  Awesome name. A good many real leading adornments are not glyphs: a country
  flag on a locale picker, an avatar on an "assign to" field, a colour swatch,
  a currency or protocol badge. Pass one as `leading` (alias `prefix`):

  ```
  InputGroup(Select("region", {items: regions}), {
    leading: Avatar(user.name, {size: "xs"}),
    label: "Region"
  })
  ```

- It lands in the same slot as `icon`, carrying `rui-input-group-icon` as well
  as the new `rui-input-group-leading`, so the group's layout and every theme's
  leading-slot rule reach it with no second selector. Passing both `leading` and
  `icon` renders the node; `icon` on its own is unchanged.
- Why it is worth a component change rather than a line of app CSS: overlaying
  an adornment on a control from outside means guessing the control's height,
  and that height is not a constant — the coarse-pointer / narrow-viewport rule
  raises inputs and selects to a 44px touch target. An app that positioned its
  flag for the 36px desktop control had it sitting across the field's top border
  on a tablet. Inside the group the adornment is a flex item on a
  `align-items: center` row, so it is centred at whatever height the shell has.

---

## 2026-09-02

### Controlled Switches, Checkboxes And Radios Now Turn Off

- Fixed a controlled `Switch` staying visibly ON after its bound value became
  `false`. Turning one on always worked, so the label beside it could read
  "Disabled" while the switch still showed as enabled — the two disagreed rather
  than both being stuck, which is what made this easy to miss.
- The cause is worth knowing if you write components: a boolean HTML attribute
  cannot express the difference between "this render is not asserting a checked
  state" and "this render asserts OFF". Both are an absent `checked`. The
  reconciler treats an absent `checked` as *leave the user's toggle alone* —
  which is correct for an uncontrolled checkbox, and was swallowing the one case
  that really is an assertion. A controlled control now publishes
  `data-checked="true" | "false"`, and the reconciler honours it in both
  directions.
- The same fix lands on `Checkbox` and on `Radio`, which had the identical
  shape. For a radio group only one case was broken: picking a *different*
  option always worked, because the browser unchecks the rest of a name group
  natively, but CLEARING the group (`value: ""`) left the previous selection
  showing.
- Uncontrolled `Switch`, `Checkbox` and `RadioItem` are unchanged — they emit no
  `data-checked`, keep owning their own state, and are still never re-asserted
  by an unrelated re-render.

---

## 2026-08-26

### Signal — A Theme For Screens You Watch, Not Read

A new built-in theme, and the first one here that is a design rather than a
re-creation. It is built on one rule the other themes do not follow: **colour is
signal, chrome is not.**

- **Added `signal`, `signal-light` and `signal-dark`.** Every other kit paints
  its brand hue onto the furniture — the primary button, the active tab, the
  selected row. On a console that is noise: an operator watching a wall of
  panels needs green to mean *healthy*, and it cannot mean that if the Save
  button is already green. So Signal's chrome is graphite end to end, and the
  only saturated things on screen are status and data. One interactive hue — an
  instrument teal — carries links, focus and selection, and is never a large
  fill.
- Everything else follows from that brief: the page is 32px graph paper; panels
  are **ruled with hairlines and cast no resting shadow**; every measured value
  is IBM Plex Mono and **tabular**, so a column of live figures never jitters as
  it updates; the focus ring is a **double hairline, inside and out**, which
  stays legible on a dense grid where a soft halo disappears; tabs are channel
  selectors — a filled box under a 2px rail; a status chip wears an **LED**; and
  the switch is rectangular, because nothing on an instrument panel is a pill.
- It is also the **densest theme in the set**: 13px body on a 3/6/10/14 spacing
  ramp with 28px controls, so a panel holds roughly twice what a consumer theme
  holds. Reach for it for observability dashboards, NOC and status walls,
  trading and ops desks, log and telemetry viewers, and admin control planes.
  `signal-dark` — near-black `#0b0e11` under `#14181d` panels — is the variant
  most control rooms run.
- Selecting it by name loads IBM Plex Sans and IBM Plex Mono, the way the other
  named themes load theirs.

### Every Component Class Now Reaches The Stylesheet

A sweep over every `rui-*` class the library puts on an element found **143 that
no selector in the sheet named**. Nothing threw and no test failed; the only
symptom was a control that looked half-built. 94 of them are styled now, the
rest are documented as deliberate, and a new test keeps the sweep honest.

- **Visible fixes.** Slider tick marks had no positioning and collapsed into one
  line of run-together numbers under the track. A Modal's children moved into a
  wrapper with no `display`, so a two-child dialog rendered with the two
  children touching. A QueryBuilder row's four `width: 100%` controls fought
  over one line and squeezed the value field to nothing. DataGrid and
  QueryBuilder dropped a **raw browser checkbox** into rows full of CSS-painted
  ones. MultiSelect's group headings, loading row and "create" action were
  unstyled text. The same for JsonTree's caret, the Gantt track, the Spotlight
  and onboarding dismiss buttons, the command-palette footer, map pins, byline
  meta, cart totals, the code-editor filename, and the diagnostics placeholders
  the runtime shows when a component or icon does not resolve.
- **Long labels stop breaking their chip.** Sixteen "label" spans — inside
  badges, pills, tags, tabs, nav rows, breadcrumbs, filter chips and multiselect
  chips — had no `min-width` floor, so a long label refused to shrink and pushed
  the rest of the control out of its container.
- **A pie slice's value is legible on any slice.** The label was a flat
  `fill: #ffffff`, which is 4.6:1 on the light theme's indigo first series and
  1.7:1 on shadcn's yellow fourth one — the number simply vanished on half the
  palette. It now paints its own outline first.
- **Presentational values moved out of `style` attributes.** An inline style
  outranks every rule a theme can write, so a colour or a radius written inline
  is a value no theme can ever change. FileUpload's progress bar shipped its
  height, radius and colours inline — with a comment explaining that it was
  there "so the bar is visible without waiting on a theme rule", which is
  exactly the trade this fixes. ActionLink's whole button-chrome reset and the
  CodeBlock filename's font override did the same. All three are rules now; only
  values the render computes (a percentage, an offset, a chart series colour)
  stay inline.
- **New guard:** `tests/component-style-coverage.test.ts` re-runs the sweep on
  every test run. A class that is emitted but never styled fails the build
  unless it is added to an allowlist with a reason, and the allowlist itself is
  checked for entries that have gone stale.

### shadcn/ui, Material UI and HeroUI, Light and Dark

The three designed-in-house themes have been replaced by faithful re-creations
of the design systems they were reaching for, each in a light and a dark
variant. A program written against tones and variants — the way the library has
always asked you to write it — now renders as a real shadcn/ui, Material UI or
HeroUI app with one attribute.

- **Added `shadcn`, `shadcn-light` and `shadcn-dark`** — shadcn/ui's default
  `neutral` theme, token for token from its own `globals.css`. White page, ink
  `#171717` primary with a near-white label, one flat `#f5f5f5` wash doing
  secondary / muted / accent duty, `rounded-md` (8px) controls inside
  `rounded-xl` (14px) cards, `shadow-xs` everywhere, the 3px 50%-alpha focus
  ring, a segmented tab strip, a square-cornered badge and a tooltip painted in
  the primary colour — set in Geist at 14px. Dark mode inverts the primary to
  `#e5e5e5` ink on `#0a0a0a`.
- **Added `mui`, `mui-light` and `mui-dark`** — Material UI's default theme.
  `#1976d2` primary, `#9c27b0` secondary, 4px radii everywhere, UPPERCASE
  500-weight buttons on `0.02857em` tracking with a 64px minimum width,
  borderless Paper separated by MUI's real three-layer elevation shadows, 56px
  outlined text fields whose outline thickens on focus, 12px helper text
  indented to clear the corner, uppercase tab labels over a 2px indicator,
  full-bleed menu rows, the charcoal 11px tooltip, and the 34×14 switch whose
  20px thumb overhangs the track — in Roboto. Dark mode is `#90caf9` on
  `#121212` with Paper at its elevation overlay.
- **Added `heroui`, `heroui-light` and `heroui-dark`** — HeroUI. `#006fee`
  primary, 12px controls inside 14px borderless cards on `shadow-medium`, filled
  `#f4f4f5` fields, hover that *dims* to `opacity: .8` instead of recolouring,
  press that scales to `.97`, a hard 2px focus outline offset 2px clear of the
  control, a rounded table header band with no row separators, and a light
  tooltip — in Inter at 16px. Dark mode is pure black behind `#18181b` surfaces
  with HeroUI's inset rim-light shadows.
- Each family's **bare name means its light variant**, so `theme="shadcn"` and
  `theme="shadcn-light"` are the same theme, and both pick up the family's CSS.
- Selecting any of them **by name loads its typeface** — Geist, Roboto or Inter —
  the way `corporate` used to load Inter + Space Grotesk. That request needs
  `fonts.googleapis.com` / `fonts.gstatic.com` in your CSP.
- **Breaking:** `modern`, `glass` and `corporate` are retired. They still
  resolve — the resolver rewrites them to `shadcn-light`, `mui-light` and
  `heroui-light`, so an existing page renders the new design rather than
  silently falling back to `light` — but they are gone from the theme picker,
  editor autocomplete, generated docs and `builtInThemes`, and they will be
  removed in a future release. Note the host now reports the *replacement's*
  name in `data-rui-theme`.
- **Breaking:** the exported `modernTheme`, `glassTheme` and `corporateTheme`
  token objects are gone. Use `shadcnLightTheme` / `shadcnDarkTheme`,
  `muiLightTheme` / `muiDarkTheme`, `herouiLightTheme` / `herouiDarkTheme`.
  Two new exports go with them: `deprecatedThemeAliases` (retired name →
  replacement) and `canonicalThemeName()`.
- Every new theme keeps the library's accessibility floor, which in three places
  means departing from the framework it copies: control boundaries are darkened
  from the source's hairline to clear the 3:1 WCAG 1.4.11 bar, `heroui-dark`
  paints link text in `#66aaf9` because HeroUI blue is only 3.8:1 on its own
  dark card (the button *fill* is untouched), and a status glyph sitting on a
  mid-tone fill takes a hue-matched dark ink instead of white.
- The theme-contrast suite was tightened while this landed: the brand hue is now
  checked in both directions — as text (via `colorLink`, the token that exists
  for exactly this) and as a fill under its own label — instead of only the
  first.

### DevTools: Faster, Calmer, and Reachable From the Keyboard

Fourteen tabs is a lot of surface, and a panel that re-renders on every runtime
event is a hostile place to type. This pass is about the difference between
"the feature exists" and "the feature is usable": everything is now reachable
without hunting for it, the panel costs microseconds instead of milliseconds per
event, and it stops fighting you while you work.

- **Command palette.** Press <kbd>Ctrl/Cmd + K</kbd> for a fuzzy search over
  every tab and every action — pick an element, arm a break, clear the theme,
  export the session — so nothing is buried behind three clicks in a tab you
  have not opened yet. Typing a word that names a tab takes you there.
- **Keyboard shortcuts.** <kbd>?</kbd> lists them all. <kbd>Alt</kbd> + a digit
  jumps to a tab, <kbd>Alt</kbd> + <kbd>[</kbd> / <kbd>]</kbd> cycles,
  <kbd>/</kbd> focuses the current tab's filter box, <kbd>Ctrl + F</kbd> finds
  in the source, and <kbd>Escape</kbd> backs out of whatever is open. The
  palette, the element picker, and the tab shortcuts fire from anywhere on the
  page — you are usually clicking the app, not the panel, when you want to
  change what the panel shows — but never while you are typing in one of the
  app's own fields.
- **Watch expressions.** Pin an Aktion expression — `$todos.length`,
  `$user.role` — and it is re-evaluated on every render, so you can watch a
  value move while you use the app instead of re-running the REPL by hand.
  Watches survive a page reload.
- **Diff two state snapshots.** The State tab can compare any two commits and
  list only what actually changed between them, down to the leaf, which is a
  much shorter read than two trees side by side.
- **Break on change.** Arm an atom and the browser pauses in the debugger the
  moment something writes to it, with the write already on the stack — the
  fastest way to answer "what is setting this?".
- **Highlight re-renders.** Optionally flash a box over every component that
  actually re-rendered in the last commit, the classic "why is this whole page
  repainting" view, and mark commits with `performance.measure` so they line up
  with the browser's own profiler.
- **Long tasks.** The panel now reports main-thread blocking it observed, so a
  janky interaction points at the frame that caused it.
- **Program history.** Every version of the running program is kept as you edit
  it in the Source tab, with a one-click revert — a bad edit is no longer a
  reload-and-lose-your-state event.
- **Find in source**, and large programs no longer cost anything to display: the
  Source tab renders a window around what you are looking at instead of rebuilding
  a thousand rows on every event.
- **Inspect is now a split view** at usable widths, with the tree and the selected
  instance's detail visible at once, arrow-key navigation, collapse/expand all,
  and a copy button on every value.
- **Editing browser storage.** The Data tab can write new `localStorage` /
  `sessionStorage` keys and edit existing ones in place, not just read them.
- **Seeding a request rule from a real request.** "Mock this", "delay", and
  "fail" on a `$query` or a logged request pre-fill the rule for you.
- **Onboarding.** The Overview tab opens with three dismissible tips, and every
  tab and control has a hint explaining what it is for.
- **Fixed: the panel stole your caret.** A field you were typing in lost focus —
  and its caret — whenever a runtime event arrived, which for the REPL meant the
  <kbd>Enter</kbd> that ran your expression also emptied the box. Focus is now
  restored by a declared key rather than by tree position, so it survives the
  panel's shape changing underneath it. Scroll offsets survive too, so a scrolled
  component tree no longer jumps to the top once a second.
- **Fixed: the panel was doing the same expensive work several times per event.**
  The program analysis and the component tree are computed once per render pass
  and shared by every caller and every tab badge, and the tree now reads the DOM
  with one query instead of one per instance.
- **Fixed: hiding library components flattened the tree.** Your components were
  all reported at depth zero rather than nested under their real parents.
- **Fixed: clicking a component in the Profiler could look like it did nothing.**
  Jumping to Inspect landed on a row that was hidden — collapsed, filtered out, or
  a library component with the Library toggle off. It now clears whatever was
  hiding the row, says what it cleared, and scrolls to it.
- **Fixed: the Routes tab reported nonsense times** ("14332s ago") by mixing the
  page's monotonic clock with wall time.
- **Fixed: "Paused" looked like "broken".** Pausing drops events by design, but
  the panel gave no sign it was ignoring them; the record button now counts what
  pausing has cost you.
- **Fixed: preferences did not stick.** The dock position, light theme, density,
  console capture, dismissed tips, and your watches are all remembered now.
- **Fixed: dragging a colour in the Theme tab** wrote a token per mouse event and
  re-rendered the whole panel each time; it now writes at most once per frame.

### DevTools Grew From Three Tabs to Fourteen

The in-page debugger (`aktion-runtime/devtools`) used to answer three questions:
what is in `$state`, what re-rendered, and what did the effects do. It now covers
the whole runtime, and — more importantly — lets you change things instead of only
watching them.

- **Inspect** is the new headline tab. It shows the live component-instance tree
  the renderer actually built, with an element picker that reaches *inside* the
  app's shadow root: click anything on the page and land on its row in the tree.
  Selecting an instance shows its props, its per-instance `$state` / `$memo`
  cells, the internal UI state a library component keeps for itself (a Tabs'
  active pane, a DataGrid's sort), what reactive paths it reads, the effects it
  owns, its box model, its computed styles, the `--rui-*` theme variables actually
  in effect on it, and the accessibility properties a screen reader would
  announce. Hovering any row draws the real box model over the element.
- **Every one of those values is editable.** Editing a `$`-bound prop writes the
  atom; editing any other prop installs a DevTools override that lasts until you
  clear it, so you can try `variant: "danger"` or `sx: { padding: 24 }` on one live
  component without touching the program. Per-instance hook cells and UI-state
  slots are writable too, and "Remount" drops an instance's memo, hooks, and UI
  state so it mounts fresh.
- **Time travel.** The runtime attaches a `$state` snapshot to every commit, so
  the State tab has a scrubber: drag back through recent commits to see what the
  store held, then restore one into the live app.
- **Network.** Every request the Aktion HTTP layer makes, with headers, bodies, a
  waterfall, and a "copy as curl" button — plus **request rules** that delay,
  mock, fail, or blackhole matching requests. Reproducing a 500, a three-second
  endpoint, or an offline device no longer needs a server or a code change, and
  leaves no `if (dev)` branch behind in the program.
- **Console.** The panel now mirrors the page console, which is where the
  runtime's own diagnostics land ("a reactive `$state` write happened during
  render…", "failed to render Button") — usually the most direct explanation of a
  reactivity bug, and easy to miss in a busy page console. Alongside it, a REPL
  that evaluates **Aktion** expressions against the live program scope: `$user.name`,
  `Util.range(0, 3)`, and `$count = 5` all mean what they mean in the source, and a
  write goes through the normal reactive path.
- **Routes** lists the patterns the program declares — read statically from the
  `$router({ … })` arms, so every route is clickable from the start rather than
  only the ones you have already visited — plus the current match, its params, and
  the navigation history.
- **Data** covers the three places state hides from the State tab: the `$query` /
  `Http({...})` cache (with refetch, cancel, and invalidate-by-key), `Store` /
  `$form` handles (with their methods callable), and browser storage.
- **Theme** is a live token editor: every resolved `--rui-*` token with a colour
  picker, contrast checks for the pairs the library actually paints, a theme
  switcher, and "copy as `$theme({…})`".
- **Source** shows the running program with diagnostics placed on their lines, an
  outline of its declarations, and an editor that validates a draft *before* you
  mount it (state is preserved across the diff, exactly as for a streamed update).
- **Test** is five tools: record your interactions and get a runnable
  `aktion-runtime/test` file with the program inlined and the final state
  asserted; audit the rendered tree for accessibility problems that each name
  their fix; measure real DSL coverage (V8 sees one line per `.aktion` file, so
  coverage has to come from the interpreter); try Testing Library queries against
  the live app and see what matches; and fuzz the UI with a few hundred random
  clicks to find the handler that throws.
- **Timeline** interleaves every commit, effect, request, navigation, log, and
  error into one ordered stream with idle gaps marked — the view you need when a
  single click produced four things across four tabs — and exports the whole
  session as JSON to attach to a bug report.
- **Overview** is the new front door: what is broken right now, what is expensive,
  and what the app is made of, with every number linking to the tab that explains
  it. **Settings** exposes the instrumentation switches (prop capture, DOM
  tagging, per-commit snapshots, network capture, DOM measuring) because a
  debugger that silently changes the timings it reports is a bad debugger.
- The panel can now dock to any edge or float, has a light theme and a compact
  density, remembers where you left it, and keeps your caret in a filter box while
  events stream in behind it.
- Profiler additions: each commit now reports how much of its time went to the DOM
  reconciler rather than to your program, and how many DOM nodes it left behind.
- Effect additions: a "Mounted" view listing every live effect with its
  subscriptions, intervals, and cleanup count — the view you need when the bug is
  that *nothing* happened, and there is therefore no event to look at — plus a
  "run now" button that fires an effect's body as if its trigger had.
- **Fixed:** a reactive `$state` write during render could abort the whole commit
  in one specific case — when focus was sitting inside another shadow root on the
  page (which is exactly what an inspector's inline editor does). Focus capture is
  now defensive: a lost caret restore never costs you the render.
- The DevTools protocol is at version 2. Everything added is optional or additive,
  so a v1 frontend still works against a v2 runtime — it just sees less. All of it
  stays dormant until a frontend subscribes: closing the panel returns the app to
  its uninstrumented speed.

### Guidance Above a Field, and an "(optional)" Marker

- Every field now takes a `description` — a line of guidance that renders
  **between the label and the control**, where a reader needs it: what to put in
  the field, as opposed to `hint`, which is a note about the value and still sits
  below. Apps used to hand-roll this by hiding the real label and rendering their
  own, which cost them the label-to-control association.
- `optional: true` marks a field optional in its label, the mirror of `required`.
  Pass a string instead of `true` to word it differently — `optional: "(facultatif)"`
  — because a component library cannot translate for you. `required` wins if both
  are set.
- Unlike the `required` star, the optional marker is **not** hidden from assistive
  tech. HTML has a `required` attribute that announces itself; it has no `optional`
  attribute, so this text is the only thing carrying the state.
- Both are available on every field that has a label — `Input`, `Select`,
  `TextArea`, `Combobox`, `MultiSelect`, `DatePicker`, `TagInput`, the rest — and
  on `FormControl`.

### A Warning Slot for a Value That Is Odd But Allowed

- Fields take a `warning` alongside `hint` and `error`, for a value that is
  accepted but probably not what was meant — a public IP address where a private
  one is expected, a date in the past. It reads as a caution rather than a
  rejection: the border turns amber, not red.
- It does **not** mark the field invalid, and it announces politely instead of
  interrupting — a warning that talks over the user's typing is worse than no
  warning.
- One message shows at a time, in the order error, warning, hint. A field that is
  both wrong and unusual has nothing to gain from saying both.

### Marking a Field Invalid Without Repeating Yourself

- New `invalid` prop: the border reddens and the control reads as invalid, with no
  message of its own. Until now the only way to redden a border was a non-empty
  `error` string, which forced you to say something — even when the explanation
  already lived somewhere better, like a requirement list or a form-level summary.
- New `describedBy` prop: space-separated ids merged into the control's
  `aria-describedby`, so an explanation that lives outside the field is still
  attached to it. The universal `aria` channel could not do this — it applies to
  the node a component returns, which for a labelled input is the wrapper, not the
  control.

### New: RequirementList

- A checklist of the rules a value has to satisfy, each marked met (check), unmet
  (cross), or **not yet checked** (dot). For password requirements, naming rules,
  policy checks — anywhere a single error string would otherwise restate every
  rule at once and leave the reader to work out which one they broke.
- The third state is the point. A rule the value has not been tested against is
  not a failed rule, and painting it red on an untouched form accuses the reader of
  a mistake they have not made.
- Pair it with a field's `invalid` and `describedBy` and the field stays red while
  the list does the explaining.
- `announce: true` has changes read out politely as the value is edited — a count,
  not the rule text, and only when the count actually changes. Off by default,
  because a list that speaks on every keystroke is worse than one that stays quiet.

### Choosing Where Toasts Appear

- `$toast.configure({position: "bottom-center"})` moves the stack the runtime
  renders for you. Until now that layer was pinned to the top-right corner and the
  only way to move it was to stop using it — read `$toast.items` and render your
  own `Toasts(...)`.
- Call it once at the top level of a program. The default is unchanged, and a
  position that is not one of the six real corners is ignored rather than passed
  through to pin the stack to nothing.

### Fixed: a bottom-center Toast Stack Pinned to Nothing

- `bottom-center` has been in the `Toasts` `position` list, and on the standalone
  `Toast`, since both shipped — but the stack had no rule for it, so asking for it
  left the stack wherever the viewport put it, usually over the page's own header.
- Centre-pinned stacks now also dismiss vertically. The sideways default slid the
  toast off the axis it was centred on, which read as drifting rather than leaving.

### Fixed: ActionLink Looked Live While Disabled

- `ActionLink` has honoured `disabled` since it shipped — the click never fired —
  but looked exactly like a working link, so the only way to find out it was inert
  was to click it. It now dims and takes a not-allowed cursor.
- Its icon gap moved from an inline style to the stylesheet, so a theme can change
  it. Same for `line-height`: the inline `font: inherit` also reset it, which
  silently beat every theme rule that tried to set one.
- New `ariaLabel`, for the case the visible label cannot cover: one "Rebuild" link
  per table row is announced identically on every row unless the name can say
  which row it belongs to.
- In the `vision` theme it now focuses in that theme's own interactive blue
  instead of falling through to the base navy.

### Fixed: an App Validator That Passed Everything

- `tools/validate-aktion-app.mjs` reported OK for programs with real problems in
  every file except the entry. It linted a **re-printed** copy of the linked
  program, and three things went wrong at once: the printed text does not re-parse
  (the formatter emits object shorthand where the parser wants `key: value`),
  `getLintWarnings` answers `[]` for source it cannot parse instead of saying so,
  and `await` is printed as an internal marker no rule matches.
- It now lints the entry and every module the linker loaded, each from its own
  file. Findings carry the real file name and the line the author wrote, and the
  most common warning of all — a consumed `await`, which parses but never suspends
  — is reachable again.

### Fixed: the Docs Version Sync Appended a Segment Every Build

- `scripts/sync-docs-version.mjs` rewrote `aktion@0.6.4` to `aktion@0.6.5`, then
  `0.6.5`, once per build. Two overlapping non-global patterns: the second
  matched the `x.y` prefix of what the first had just written. Being non-global it
  also never reached the file's second version string, so one URL rotted while the
  other went stale.

### A Select No Longer Loses Its Value When Its Option List Grows

- Re-rendering a `<select>` with **more** options than it currently shows used to
  drop the selected value and fall back to the first option, whenever the value
  the render asked for sat past the end of the old list.
- The cause was in the reconciler: it moves the fresh element's surplus
  `<option>` nodes into the live element, which empties the fresh `<select>` of
  the very options that carried its selectedness — and then read `value` off that
  emptied node. A single-line select with nothing selected reports its *first*
  option, so the live control was faithfully set to a value nothing asked for.
- The reconciler now captures the fresh select's value **before** touching its
  children, so the value the render asked for is the value that lands. A render
  that widens the list *and* moves the selection still applies as asked.
- Visible symptom this fixes: a picker whose options depend on another control —
  a location list that widens when a "private" option is chosen, say — showed the
  first entry while the program's state still held the operator's real choice. A
  control saying one thing over a form that submits another.
- The executable defect note for this (`tests/coverage-morph-contract.test.ts`,
  "should resolve a `<select>` value against options only the fresh tree has") is
  now a passing contract rather than an `it.fails`.

---

## 2026-08-20

### Redesigned DataGrid Column Settings

- The column-settings panel is now a titled "Table settings" sheet with a
  sub-heading, a drag handle, pin and checkbox on every row, and its reset action
  moved out of the header into a footer that says "Reset to default" — it used to
  sit one mis-click away from the close button while discarding a whole layout.
- **Pinning a column now moves it.** Pinned columns are hoisted to the front of
  the table and above a divider in the panel, in the order they were pinned.
  Previously a pinned column stuck to the edge of the viewport but never changed
  places, so it could sit visually to the right of an unpinned one.
- That divider is a real boundary: dragging and arrow-key reordering both stop at
  it, so columns rearrange freely within the pinned group or within the unpinned
  group, and the only way to move one between them is the pin itself.
- The panel's checkbox is now the same control the rest of the library uses, so
  it picks up each theme's own checkbox styling instead of the browser default.
- **The last visible column can no longer be hidden.** Its checkbox is disabled
  and explains why. A grid with every column hidden renders nothing over nothing,
  and the only way back was the panel the user had just emptied.
- Hiding or pinning a column no longer drops keyboard focus. The panel rebuilds
  itself on those actions, which used to throw away the control the user was
  standing on — after which Escape no longer closed the panel.

### Opening the DataGrid Column Panel From Your Own Button

- New `columnMenuOpen` (a two-way binding) and `onColumnMenuOpenChange` let a
  page open and close the column-settings panel from anywhere — a button in your
  own toolbar, a keyboard shortcut, a menu item.
- `columnMenuAnchor` takes a CSS selector for the element the panel should hang
  off, and `columnMenuButton: false` drops the in-header icon while keeping the
  panel and everything it configures. The built-in trigger stays the default, so
  grids that do not ask for any of this are unchanged.
- `columnMenuTitle`, `columnMenuDescription` and `columnMenuResetLabel` accept
  translated strings — the panel's three labels were the one grid surface with no
  way to localise it. Passing an empty `columnMenuDescription` drops that line.

## 2026-08-19

### Reading a File the User Picked

- Added `$util.readFile(pick, { as?, maxSize? })`. `FileUpload` hands the picked
  files to an `action` callback and nowhere else — a `File` is not serialisable,
  so it can never travel through a `$variable` — but until now there was no way
  to then read one: `FileReader` is not a permitted host global under the `"safe"`
  global-access policy, so any program that wanted the contents of a picked
  `.pub`, `.csv` or `.json` had to run unrestricted. This is that read, as a
  capability the runtime grants.
- Pass the pick straight through (`$util.readFile(files)`) or a single `File` —
  a `FileList`, an array and a lone file are all accepted, and the first readable
  entry is used. `as` selects the representation: `"text"` (default, UTF-8),
  `"dataUrl"` for an inline preview, or `"base64"` for a JSON body. `maxSize`
  rejects a larger file without reading it.
- It never rejects. Every failure — no file, an unreadable one, an over-size one,
  a host with no reader — resolves an empty string, because `await` in Aktion does
  not suspend, so a rejection would surface as an unhandled promise instead of at
  the call site. Branch on an empty result.

### Callout Renders Correctly on the Exos (`vision`) Theme

- Fixed the icon on a `compact` Callout landing below and to the right of its
  own text, overlapping the headline and spilling past the bottom border. On
  this theme the icon is positioned into the panel's padding box, but `compact`
  only shrank the padding — the icon stayed pinned to the roomier layout's
  coordinates. The padding, the icon's position and the headline's indent are
  now driven by one set of custom properties, so a density change moves all
  three together. Nothing about the default (non-compact) Callout changes.
- Fixed `hideIcon` (and `icon: false`) leaving the headline indented past an
  icon that was never drawn. Callout now publishes `data-has-icon` on its root
  element, so any theme can drop the indent without guessing from the DOM.
- Fixed `danger`, `error` and `neutral` Callout icons being invisible. The theme
  draws the icon as a bare glyph rather than a filled disc, but the glyph kept
  the white ink meant for the disc it no longer sat on — white on a white card.
  Each tone's icon now takes the same semantic colour as its headline.
- Fixed an `error`-tone Callout drawing a red status bar above a default-coloured
  headline; `error` now matches `danger`, as it already did everywhere else.

### Smooth, Predictable Column Reordering in the DataGrid Column Menu

- Reordering columns is now a pointer-driven drag: the row you grab follows the
  cursor and the rows it passes slide out of its way, so the gap on screen is
  exactly where the column will land. Previously the drop position depended on
  which way you were dragging — releasing on a row put the column *after* it when
  moving down but *before* it when moving up — and the only hint was a marker
  that pointed at the wrong gap half the time, flickered as the cursor crossed
  each row's contents, and nudged the whole list as it moved.
- Columns can now be reordered from the keyboard: focus a row's drag handle and
  press the up or down arrow keys. The handle is a real button with a label, so
  reordering is reachable with a screen reader for the first time.
- The list auto-scrolls when a drag reaches its top or bottom edge, so columns
  can be moved across a menu taller than the window.
- Dragging respects "reduced motion", cancels cleanly on `Escape`, and no longer
  starts when the press lands on a row's checkbox or pin button.
- Fixed reordering not starting at all in Firefox, which requires drag data to be
  set before it will begin a native drag.

### Fixed

- The VS Code extension's version now matches the runtime again (0.6.4); it was
  left at 0.6.3 by the last release, which broke the lockstep check.

### A First-Class `testId` Prop on Every Component

- Every component now accepts `testId`, which writes `data-testid` on the
  rendered root element. Reaching for a test hook used to mean
  `data: { testid: "row" }` — a spelling that reads as incidental metadata, and
  that does not work at all on the six components declaring a `data` prop of
  their own (`LineChart`, `JsonTree`, `Async`, `Draggable`, `Lottie`, `QRCode`),
  where the component's own prop shadows the universal channel. `testId` reaches
  all of them, and wins when more than one spelling is present. The lowercase
  `testid` is accepted as an alias.
- The value is used exactly as written — there is no character allow-list, so a
  test id may contain slashes, colons, spaces or non-ASCII text. A `data-testid`
  is an attribute *value*, not a selector, so there is nothing to sanitise on the
  way in; escaping belongs on the query side, which leads to the next entry.
- `within(node).getByTestId(...)` and its `query`/`queryAll` siblings now escape
  the id before building their CSS selector, the way `screen.getByTestId` always
  did. Previously an id containing a quote or a backslash produced a broken
  selector rather than a match.
- Two things worth knowing. `testId` marks a component's **root** element: on a
  form field that has a label, that root is the `.rui-field` wrapper rather than
  the control inside it, so reach the control with
  `within(getByTestId("email")).getByRole("textbox")`. And a component that
  renders nothing — `Show(false, …)` with no fallback — has no element to carry
  the attribute, so `queryByTestId` correctly answers `null`.

## 2026-08-18

### A Toast No Longer Resets the Rest of the Page

Showing a toast quietly re-keyed every component in the program, so unrelated
UI state elsewhere on the page snapped back to its defaults.

- Fixed component-local UI state being discarded whenever a toast appeared or
  auto-dismissed. Because the auto-injected toast stack is a sibling of the
  program root, the root moved to a different position in the tree for as long
  as a toast was on screen — and per-instance state is keyed by tree position,
  so one `$toast.success("Saved")` reset the active `Tabs` pane to its
  `defaultValue`, closed any open `Popover` / `DropdownMenu`, and dropped each
  `DataGrid`'s sort, page and column layout. The UI root is now always rendered
  at a fixed position, so a toast changes nothing but the toast.

### Toolbar Actions Stay Right-Aligned

- Fixed `Toolbar`'s `right` slot rendering hard LEFT once the bar wrapped onto
  two rows — the common case being a long hint or filter row in `left`.
  `justify-content` is resolved per flex line, so a right slot alone on the
  second line was left at flex-start; it now takes an auto left margin (unless a
  `center` slot is present, which still needs that space).

### DataGrid Column Settings Actually Repaint the Table

- Fixed hiding, pinning or reordering a column from the settings panel storing
  the new layout while leaving the visible table unchanged. The panel is promoted
  into the top layer, and where the `popover` API is missing the floating layer
  reparents it out of the grid — its controls then could not find the grid to
  repaint. Affects Safari < 17, Firefox < 125, and headless DOM implementations.
- `persistKey` is now mirrored onto the grid as `data-persist-key`, so the
  localStorage slot a grid uses is visible in DevTools — two grids sharing a key
  silently fight over one saved layout, and nothing on screen looks wrong.

### Scoped Test Queries Can Assert Absence

- Added `queryAllByText`, `queryAllByRole` and `queryAllByTestId` to
  `within(node)`. The scoped suite stopped at `getAll*` and the single-element
  `query*`, so `within(panel)` could assert "exactly one" but never "none" — the
  shape every "this region no longer offers X" test needs. `Screen` has had them
  all along. Also documented the one place the scoped surface diverges from
  `Screen`: its `getAll*` answers `[]` instead of throwing.

### Readable Destructive Buttons in the Vision Theme

- Fixed the `vision` theme drawing danger-toned ink in the danger FILL colour,
  which made every danger-filled surface blank: a solid red `ConfirmDialog`
  confirm button with a red label, a red badge with a red count, and the same
  for the danger `Button` / `IconButton` variant, the danger toast icon and the
  error step marker. The ink is now white on that fill (6.00:1).
- Added a theme check that no `colorOn<Tone>` token may hold its own fill
  colour, across the private theme registry as well as the public one — the
  reason this one shipped unnoticed.

---

## 2026-08-16

### Monorepo Module Resolution

`.aktion` imports could only be relative, and only within the Vite project root.
A shared `.aktion` library in a sibling package therefore needed either a
`../../../..` chain plus `allowOutsideRoot: true` — which removes the containment
boundary entirely — or a copy of the library per app. Both are now unnecessary.

- Added `alias` to the Vite plugin and to `compileAktionFile` /
  `compileAktionSource`, mapping a bare specifier prefix to a directory:
  `aktion({ alias: { "@acme/ui": "…/libs/ui/src" } })` makes
  `import { Button } from "@acme/ui/button.aktion"` resolve. The longest matching
  prefix wins, and an aliased import cannot climb out of the directory its alias
  names — so an alias widens resolution by exactly that directory rather than
  lifting the boundary.
- Added `roots`, for a sibling package imported by relative path instead of by
  alias.
- Added `aktion.config.json`. The plugin, the compile API and both validators now
  look for the nearest one at or above the project root and read `alias` / `roots`
  from it, so a repository declares its shared packages once instead of restating
  them in every app's config and every CI command. A malformed config is ignored
  rather than failing a build that never asked for one.
- Import specifiers may now omit the extension: `"./lib/format"` finds
  `lib/format.aktion`, and `"./lib"` finds `lib/index.aktion`. Previously only the
  multi-module validator did this, so an extensionless import validated and then
  failed to build.
- Exported `createNodeResolver`, `loadAktionConfig` and `mergeResolveOptions` from
  `aktion-runtime/vite`, so a build, a test and a CI validation share one answer to
  "what does this specifier point at" instead of each implementing their own.
- **Changed:** an unresolvable import now fails at resolve time with
  `Cannot resolve import "./missing.aktion"` (naming the specifier the author
  wrote) rather than at load time with `Failed to load imported module "<abs path>"`.

### New Lint Warning: an Awaited Value Is the Promise

`await` parses so that JavaScript-shaped source still compiles, but it does not
suspend — bodies run synchronously and nothing unwraps the thenable, so the value
of `await expr` is the promise. `const ok = await $util.copy(value)` is therefore
always truthy, and the "copied to clipboard" branch runs even when the write
failed. This was documented but silent: the parse succeeds, the schema check
passes, and the program renders.

- Added the `awaited-value` lint warning, reported by `getDiagnostics`,
  `getLintWarnings` and both `tools/validate-aktion*.mjs` validators.
- Only a **consumed** result is flagged — bound to a name, used as a condition, or
  passed as an argument. A bare `await f()` statement whose value is discarded is
  a readability marker with no wrong value attached, and is left alone.

### Fixed: the Multi-Module Validator Never Reported Anything

`tools/validate-aktion-app.mjs` called the three-argument `linkProgram` with two
arguments, so it parsed the entry's *path string* as the program instead of the
file's contents. That program has no imports and no component calls, so the tool
printed `OK` and exited 0 for every input — including a file whose imports did not
resolve and a file naming components that do not exist. Any CI gate built on it was
passing vacuously.

- Fixed the call, so the tool links and checks the real program.
- The lint pass now runs. It needs source text rather than a `Program`, which the
  linker does not return, so `printProgram` is now exported from
  `aktion-runtime/language` and the merged program is re-emitted for it.
- Added `--alias <prefix>=<dir>` and `--root <dir>` flags, and `aktion.config.json`
  support, so the validator resolves imports exactly as the build does.
- A missing entry file is now reported instead of passing.
- Added `tests/validate-tools.test.ts`, which spawns both validators and asserts
  they reject bad input. Neither tool had any test coverage, which is why this
  survived.

---

## 2026-08-15

### Docs, Providers, and Dev UX

- Added the `UIProvider` interoperability layer and `setUIProvider()` so Aktion can target external design systems like Material UI, Bootstrap, and ShadCN.
- Reworked the `UI Providers` docs and homepage orchestration section with live CDN-backed provider previews, forked source/output examples, and theme-aware embedded demos.
- Added docs version syncing from `package.json`, so version badges and snippets no longer drift after releases.
- Improved docs polish with a seamless looping scroll-progress gradient.
- Tightened embedded preview sandboxing by removing unnecessary `allow-same-origin` from demo iframes.
- Vite now watches `*.aktion` files during development and triggers a hot reload when they change.

---

## 2026-08-13

### DataGrid Column Tooling — Corrections

The column menu, drag-resize and scroll arrows added earlier today each worked in
isolation but interfered with the table around them. This pass reworks how all
three attach to the grid.

- **Breaking (visual):** the column-settings button is no longer a table column.
  It overlays the top-right of the header instead, so it costs the table no width,
  the last column's cells are as wide as its header again, and every row is one
  cell shorter. A stylesheet that targeted `.rui-data-grid-col-menu-cell` should
  target `.rui-data-grid-col-menu` (the overlay) instead, and `th:last-child` /
  `td:last-child` rules now land on the last real column — new `[data-last="true"]`
  attributes are available on both the header and body cells of that column.
- Fixed drag-resize moving the wrong thing. Widths are now declared once in a
  `<colgroup>` and the table switches to a fixed layout on the first drag, so a
  narrowed column truncates (with an ellipsis for plain text; a clean clip for a
  cell built out of components). Previously the width was written onto every body
  cell under the default auto layout, where the content's own minimum width wins:
  the column refused to shrink and its text ran across the neighbouring cell.
  As a side-effect the filter row now resizes with its column instead of skewing
  out of line, and the grid keeps its column widths while data changes.
- A `resizable` grid ends every row with one empty, `aria-hidden`,
  `role="presentation"` filler cell. It absorbs whatever width the columns do not
  use, which is what keeps a drag exact — without it, fixed layout shares the
  leftover space out over every column, so narrowing one widened all the others.
  It is zero-width whenever the columns already fill the grid.
- Column resizing is now operable by keyboard (focus a divider, then arrow keys,
  or Home to auto-fit) and by touch, and no longer breaks on a column whose header
  contains a quote.
- Fixed the scroll arrows disappearing for good after any unrelated re-render, and
  the arrows travelling out of view exactly when they were needed. They are now
  part of the rendered tree and anchored to a non-scrolling frame around the
  scroll port.
- Redesigned the scroll hint: a 20px chevron in the header band at each end that
  has content behind it, plus a soft fade at that edge. It no longer sits on top of
  any data cell. New `scrollArrows` prop (default `true`) turns it off.
- The scroll port is now keyboard-focusable while it overflows, so the columns can
  be reached with the arrow keys and not only with a pointer (WCAG 2.1.1).
- Fixed the column-settings panel being clipped by the grid's own scroll box (and
  by any `overflow: hidden` card around it). It is promoted out of every clipping
  ancestor like every other menu in the library, and closes on Escape.
- Fixed typing in a column filter losing the caret after the first character: the
  header was rebuilt on every repaint, which replaced the input being typed into.
- Fixed a column added after the first render never appearing, and a stale saved
  layout being able to keep a column that no longer exists.
- Fixed pinned columns overlapping each other, and sliding underneath the
  selection checkbox / row-number cells. Offsets are measured from the live header
  rather than guessed at 150px per column.
- Fixed `Table` and `DataGrid` failing to render at all when a column was
  conditional — `permitted ? Col(...) : null` now simply omits that column.
- The `vision` theme now dresses `DataGrid` the way it already dressed `Table`
  (white header cell, navy uppercase label, hairline rows, pale-blue row hover),
  and styles the new column-menu button, settings panel and scroll chevrons in its
  own idiom. Apps no longer need to restate the head treatment themselves.

### DataGrid UX Refinements

- Fixed pinned cells on striped and selected rows showing content bleed-through during horizontal scrolling. Pinned cells now use opaque backgrounds instead of semi-transparent tints, so scrolled content behind them is fully hidden.
- Added a close button (×) to the column settings panel header, next to the existing "Reset" button. The panel can now be dismissed without clicking outside.
- Fixed filter row cells for pinned columns not being sticky — filter inputs now stay in place during horizontal scrolling, matching the header and body cell behavior.
- The column menu icon is now pinned to the right edge of the header row so it remains visible during horizontal scrolling on narrow viewports.
- Improved column resize handles: the clickable area is now 12px wide (up from 4px) and all resize dividers light up when hovering anywhere on the header row, making them discoverable at a glance.
- Fixed resize reliability: the drag handler now resolves the live DOM element from the event instead of a closure-captured reference, so resizing works consistently after re-renders.
- Moved the column settings button from the toolbar into the header row as a compact icon-only button, keeping the grid chrome minimal.
- Fixed column hiding not hiding headers: hiding a column via the column settings panel now correctly removes both the header cell and the filter cell, not just the body cells.
- Fixed the column settings panel closing unexpectedly when toggling visibility or pinning. The panel now stays open until the user clicks outside it.
- Upgraded the DataGrid example in the component catalog to three tabbed demos: Basic (sort, filter, selection), Advanced (pinning, resizing, column menu, global search, persistence), and Inventory (export, row numbers, hover highlights).
- Fixed the column settings menu not closing when re-clicking the button or clicking outside. The root cause was shadow DOM event retargeting — the close handler now uses `composedPath()` and mousedown propagation is stopped at the menu wrapper level.
- Fixed pinned columns being moved to the front of the table — pinned columns now stay at their original position and become sticky during horizontal scroll without changing order.
- Fixed pinned column headers not being sticky — the header cell now has `position: sticky` with the correct z-index (higher than body cells) and a border shadow for visual separation.
- Added 22 unit tests covering column hiding/showing, menu panel persistence, menu toggle, column pinning position/stickiness, global search, row numbers, resize handles, cell wrapping, hover highlights, menu placement, `initiallyHidden`, and SSR with advanced props.

### DataGrid Advanced Column Management

- Added column hiding/showing: set `columnMenu=true` to reveal a settings panel where users can toggle column visibility.
- Added column reordering: drag-and-drop columns in the settings panel to rearrange them.
- Added column pinning: pin columns to the left edge so they stay visible during horizontal scrolling. Set `Col(pinned: "left")` or toggle from the settings panel.
- Added column resizing: set `resizable=true` to let users drag column header borders. Double-click to auto-fit. Per-column `Col(resizable:)` overrides the grid-level setting. New `Col(minWidth:)` and `Col(maxWidth:)` props constrain the range.
- Added horizontal scroll arrows: small overlay buttons appear on the edges of horizontally scrollable grids, making scroll affordance visible without blocking data.
- Added cell truncation with tooltips: set `wrapCells=false` for single-line cells with ellipsis. Hovering reveals the full content. Custom component cells render normally. Per-column `Col(wrap:)` overrides.
- Added global search: pass `globalSearch` (bind a `$variable`) to show a cross-column search bar that filters across all columns.
- Added row numbers: set `rowNumbers=true` for a leading row-number column.
- Added `highlightOnHover` prop (default true) to control row hover highlighting.
- Added localStorage persistence: set `persistKey="myTable"` to save column widths, order, visibility, and pinning across page refreshes.
- All new features are opt-in via new props — existing DataGrid usage is unaffected.

### Expanded Unit Test Coverage

- Added dedicated unit tests for 8 previously uncovered source modules: lexer, streaming frontier, grammar/stream tokenizer, HTML sanitizer, reactive environment manager, delta protocol, AST inspector, and floating positioning layer.
- Grew the test suite from 119 to 127 test files (2,567 to 2,801 individual tests), covering all non-trivial source files.

---

## 2026-08-12

### Claude Plugin & v0.6.3 Release

- Published the Aktion plugin for Claude, including marketplace metadata, plugin configuration, and distribution documentation.
- Released **v0.6.3** with testing library improvements:
  - Exposed the full query matrix on `Screen` (`queryAllByRole`, `findAllByRole`, `getAllByLabelText`, etc.) so every query family has all six flavours.
  - Added `screen.state.planned` to check whether the program has completed its first render.
  - Fixed `screen.waitForState()` silently timing out in multi-file programs due to unresolved module-local atom names.
  - Fixed `screen.state.set()` before the first flush writing to the wrong atom without any error.
  - Fixed `cleanup()` leaking the route hash into the next test, causing ordering-dependent failures.
- Updated documentation for state management and query methods.

---

## 2026-08-11

### Select `emptyLabel` & Effect Fixes

- Added an `emptyLabel` prop to the `Select` component so developers can show a message when the options list is empty (e.g. "No results found").
- Fixed local variables inside `$effect` bodies not binding correctly to their enclosing scope.

---

## 2026-08-09

### v0.6.2 — Accessibility & DataGrid Fixes

- Released **v0.6.2**.
- Added `labelHidden` prop to `Checkbox`, `Switch`, `Select`, `Combobox`, `MultiSelect`, `CheckBoxGroup`, and `Radio` — the label stays in the accessibility tree but is visually hidden (useful for controls in table cells).
- Added a `fitted` prop to `Tabs` that stretches the tab strip evenly across its container.
- Fixed `delete obj[key]` doing nothing when using a computed key — it now correctly removes the entry.
- Fixed `DataGrid` ignoring explicit `align` on numeric columns — an explicit `align: "left"` now takes precedence over the default right-alignment.
- Added an interactive learning game with 12 progressive levels teaching Aktion concepts.
- Added 20+ new full-app demo examples across AI, commerce, dashboard, and website categories.
- Introduced a dedicated custom-components documentation page.

---

## 2026-08-02

### Corporate Theme Redesign & Breadcrumb Navigation

- Completely redesigned the **corporate** theme with a contemporary look: graphite canvas, deep-teal brand colour, square-shouldered buttons, flat hairline cards, and Inter + Space Grotesk typography.
- Made `Breadcrumb` crumbs navigable by default — plain string trails now auto-derive their own routes. Added `autoLink` and `homeIcon` props for customisation.
- Fixed Playground example state management issues.

---

## 2026-08-01

### v0.6.0 — Major Release

Released **v0.6.0**, the largest update to date:

- **7 new components:** `Pill`, `LoadingDots`, `ButtonGroup`, `InputGroup`, `CardSection`, `ActionStripe`, and `FilterPill`.
- **Themes now auto-load web fonts** when selected by name (e.g. `theme="corporate"` loads Inter and Space Grotesk automatically).
- **28 new theme tokens** for finer customisation (link colours, status text colours, font size scale, syntax highlighting palette, and more).
- **Global access policy** (`setGlobalAccessPolicy`) lets hosts restrict what untrusted programs can reach — `"safe"` mode blocks `eval`, `fetch`, `document`, `localStorage`, and more.
- **759 new props across 209 components** in coherent families: field shell props, loading/empty/error states, accessibility attributes, open-state controls, controlled values, clickable containers, locale/currency support, and density options.
- **Two universal props** (`role` and `dataAttrs`) now accepted on every component.
- **Security hardening:** HTML sanitiser for rich text, SVG allow-list, `$head` field allow-list, cookie `SameSite` enforcement, `$script` URL validation, CSV formula injection protection, regex cost-bounding, and prototype-chain access blocking.
- **LSP language server** (`editors/lsp/`) — a standalone, zero-dependency server providing diagnostics, completions, hover, formatting, and more over stdio for any LSP-capable editor.
- **JetBrains plugin** (`editors/jetbrains/`) — IntelliJ/WebStorm/PyCharm support for `.aktion` files via the LSP server.
- **Agent skill system** (`skills/aktion/`) — structured authoring knowledge for AI coding agents, auto-generated from the language surface and validated on every build.
- **Multi-file app validator** (`tools/validate-aktion-app.mjs`) that resolves imports before reporting diagnostics.
- Added `LICENSE` and `SECURITY.md` files.
- Updated `create-aktion` templates to v0.6.0 with upgraded Vite (6.4.3), Vitest (3.2.7), and happy-dom (20.11.1).
- Upgraded VS Code extension dependencies to match v0.6.0.

---

## 2026-07-28

### New Components & Dependency Updates

- Added `Pill` component for soft, tinted status labels (e.g. "Active", "Pending").
- Added `ButtonGroup` for edge-to-edge joined buttons and `InputGroup` for combined field + icon + action layouts.
- Added `ActionStripe` component for full-width interactive navigation rows (settings screens, drill-down lists).
- Enhanced `CardHeader` with an optional `eyebrow` prop for secondary context above the title.
- Built-in themes now automatically load their web fonts when selected.
- Added new chat-completion model options to the chatbot demo.
- Bumped version to **0.5.16**.
- Upgraded internal dependencies: `brace-expansion`, `fast-uri`, `nanoid`, `postcss`.

---

## 2026-07-19

### Lockfile Sync

- Aligned `package-lock.json` with `aktion-runtime` v0.5.15.

---

## 2026-07-05

### Documentation Cleanup

- Removed outdated feature proposal and feedback documents (`features-suggestions-list.md`, `feedbacks-opus-2.md`, `feedbacks.md`) that were no longer relevant.

---

## 2026-07-01

### Component Rename

- Renamed `ProgressBar` to `Progress` in the tutorial for consistency with the component library.

---

## 2026-06-28

### Documentation Simplification

- Simplified Button and Text component examples on the docs homepage for better readability.

---

## 2026-06-18

### `sx` Styling Prop Documentation

- Added a comprehensive documentation page (`sx.html`) for the `sx` styling prop, covering usage, benefits, and examples for theme-safe component styling.
- Added a scroll progress indicator to the docs homepage.
- Enhanced layout and chat streaming showcases in the documentation.

---

## 2026-06-15

### v0.5.15 — Language Features & Theme Cleanup

- Released **v0.5.15**.
- **Loose equality now works like JavaScript:** `==`/`!=` follow abstract equality rules, so `x == null` correctly matches both `null` and `undefined`.
- **String comparison works:** relational operators (`<`, `>`) now compare strings lexicographically, so alphabetical sorting functions correctly.
- **Nested destructuring** is now supported in `let`/`const`/`var`, function parameters, and `for-of` loops (e.g. `let { data: { items: [first] } } = resp`).
- Fixed inconsistencies in theme documentation — corrected built-in theme count from seven to six.
- Updated version numbers across all packages and documentation.

---

## 2026-06-14

### Toast Auto-Render, DataGrid Enhancements & Mobile Support

- **`$toast` notifications now auto-render** — calling `$toast.show()` / `.success()` / `.error()` displays toasts automatically without manually wiring them into the app. Custom placement still works.
- **DataGrid `Col` render function** now receives the original row index and a header-keyed row object, keeping sibling lookups accurate after sorting.
- **New `getLintWarnings` function** for static analysis that flags common coding pitfalls during development.
- Updated tutorial content to reflect 13 levels (up from 11) and simplified code examples.
- Removed unnecessary margin attribute from the playground app element.
- Implemented a **mobile dropdown menu** for better navigation on small screens.
- Improved **mobile responsiveness** across all documentation pages with refined CSS for grids, buttons, and layouts.
- Updated site assets version and enhanced accessibility with improved ARIA attributes.

---

## 2026-06-13

### Theme Generator & Accessibility Docs

- Added a **visual theme generator** (`theme-generator.html`) for customising colours, typography, and other theme tokens with a live preview.
- Updated component count to 270+ across documentation.
- Enhanced accessibility documentation with new examples for `FocusTrap` and `LiveRegion`.
- Revised deployment instructions for server-side rendering and state management.
