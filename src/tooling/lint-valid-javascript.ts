/**
 * Lints for source Aktion accepts although JavaScript does not.
 *
 * An `.aktion` file is meant to be valid JavaScript (a module, so strict mode), so
 * that ESLint, Prettier and an editor can read it. A few constructs parse here
 * anyway, and each one is a SyntaxError (or means something else) in JavaScript.
 * Rejecting them would break programs that run today, so each is a warning with a
 * stable `code`. All of them are on by default and `{ validJavaScript: false }`
 * turns them off.
 *
 * | code | lint | JavaScript says |
 * | --- | --- | --- |
 * | W201 | `top-level-return` | `return` is only valid in a function |
 * | W202 | `stray-break-continue` | `break` needs a loop or `switch`, `continue` a loop |
 * | W203 | `duplicate-declaration` | a `let` / `const` name is declared twice in one scope |
 * | W204 | `await-outside-async` | `await` needs an `async` function (or the module top level) |
 * | W205 | `delete-identifier` | `delete x` is a strict-mode SyntaxError |
 * | W206 | `legacy-octal` | `010` is a strict-mode SyntaxError (and is 8, not 10) |
 * | W207 | `optional-chain-assignment` | `a?.b = 1` is not a valid assignment target |
 * | W208 | `continuation-line` | a line starting with `-1` continues the previous expression as `a - 1` |
 *
 * W208 is reported by `lintContinuationLine` in `language-service.ts`; the rest are here.
 */

import type { Diagnostic } from "./language-service.js";
import type { Program } from "../parser/types.js";
import { tokenize } from "../parser/index.js";

type Node = Record<string, unknown>;
type Loc = { line: number; column: number } | undefined;

const warn = (code: string, loc: Loc, message: string): Diagnostic => ({
  line: loc?.line ?? 0,
  column: loc?.column ?? 0,
  severity: "warning",
  code,
  message,
});

const isNode = (value: unknown): value is Node => typeof value === "object" && value !== null;

/** Statements that open a function body of their own. */
const FUNCTION_KINDS: ReadonlySet<string> = new Set([
  "ComponentDeclaration",
  "ActionDeclaration",
  "HookDeclaration",
  "EffectDeclaration",
  "Lambda",
]);

const AWAIT_IN_FUNCTION =
  "`await` is a SyntaxError in JavaScript outside an `async` function (it is only valid there and at the top level of a module). Mark the enclosing function `async`; Aktion does not suspend either way.";
const AWAIT_IN_CALLBACK =
  "`await` is a SyntaxError in JavaScript outside an `async` function (it is only valid there and at the top level of a module). Aktion has no `async` arrows, so this callback cannot be marked `async`: chain Promises with `.then(...)` instead.";

const LOOP_KINDS: ReadonlySet<string> = new Set([
  "ForOfStatement",
  "ForInStatement",
  "ForClassicStatement",
  "WhileStatement",
  "DoWhileStatement",
]);

const bindingKey = (name: string, isState: unknown): string => (isState === true ? `$${name}` : name);

/** Names a destructuring pattern introduces, nested patterns included. */
function patternNames(pattern: unknown, out: string[] = []): string[] {
  if (!isNode(pattern)) return out;
  for (const binding of (pattern["bindings"] as Node[] | undefined) ?? []) {
    if (isNode(binding["pattern"])) patternNames(binding["pattern"], out);
    else if (typeof binding["name"] === "string" && binding["name"] !== "") out.push(binding["name"]);
  }
  return out;
}

export function lintValidJavaScript(program: Program, source: string): Diagnostic[] {
  const warnings: Diagnostic[] = [];

  // ---- W201 top-level return -------------------------------------------------
  for (const stmt of program.statements as unknown as Node[]) {
    if (stmt["kind"] === "Return") {
      warnings.push(
        warn("W201", stmt["loc"] as Loc, "`return` at the top level is a SyntaxError in JavaScript: it is only valid inside a function. Aktion ignores it."),
      );
    }
  }

  // ---- W202, W204, W205, W207, one walk with context --------------------------
  interface Context {
    loop: boolean;
    switched: boolean;
    asyncOk: boolean;
    /** Whether the enclosing function could be written `async` in Aktion (arrows, methods and `$effect` callbacks cannot). */
    canBeAsync: boolean;
    /** Position of the nearest enclosing node that has one, for nodes that carry none (`delete x`). */
    near?: Loc;
  }
  const visit = (node: unknown, ctx: Context): void => {
    if (Array.isArray(node)) {
      for (const child of node) visit(child, ctx);
      return;
    }
    if (!isNode(node)) return;
    const kind = node["kind"];
    if (isNode(node["loc"])) ctx = { ...ctx, near: node["loc"] as Loc };
    let next = ctx;
    if (typeof kind === "string") {
      if (FUNCTION_KINDS.has(kind)) {
        next = { loop: false, switched: false, asyncOk: node["async"] === true, canBeAsync: kind !== "Lambda" && kind !== "EffectDeclaration", near: ctx.near };
      } else if (LOOP_KINDS.has(kind)) {
        next = { ...ctx, loop: true };
      } else if (kind === "SwitchStatement") {
        next = { ...ctx, switched: true };
      } else if (kind === "BreakStatement" && !ctx.loop && !ctx.switched) {
        warnings.push(warn("W202", node["loc"] as Loc, "`break` outside a loop or `switch` is a SyntaxError in JavaScript. Aktion ends the current function silently."));
      } else if (kind === "ContinueStatement" && !ctx.loop) {
        warnings.push(warn("W202", node["loc"] as Loc, "`continue` outside a loop is a SyntaxError in JavaScript."));
      } else if (
        (kind === "Await" || (kind === "BuiltinCall" && node["name"] === "__rui_await__")) &&
        !ctx.asyncOk
      ) {
        warnings.push(
          warn("W204", node["loc"] as Loc, ctx.canBeAsync ? AWAIT_IN_FUNCTION : AWAIT_IN_CALLBACK),
        );
      } else if (kind === "Unary" && node["operator"] === "delete" && isNode(node["argument"]) && node["argument"]["kind"] === "Identifier") {
        warnings.push(
          warn("W205", (node["loc"] as Loc) ?? ctx.near, "`delete` of a plain variable is a SyntaxError in a JavaScript module (strict mode). Delete a property (`delete obj.key`) instead."),
        );
      } else if (kind === "BuiltinCall" && WRITE_BUILTINS.has(String(node["name"]))) {
        const target = (node["arguments"] as unknown[] | undefined)?.[0];
        if (hasOptionalLink(target)) {
          warnings.push(
            warn("W207", node["loc"] as Loc, "An optional chain (`a?.b`) cannot be assigned to or updated: `a?.b = 1` is a SyntaxError in JavaScript. Guard with `if (a) { a.b = 1 }`."),
          );
        }
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === "loc" || key.endsWith("Comments")) continue;
      visit(value, next);
    }
  };
  const TOP: Context = { loop: false, switched: false, asyncOk: true, canBeAsync: true };
  visit(program.statements, TOP);

  // ---- W203 duplicate declarations ---------------------------------------------
  type Entry = { lexical: boolean; line: number };
  const scope = (
    statements: readonly unknown[],
    options: { moduleTop: boolean; params?: readonly string[] },
  ): void => {
    const seen = new Map<string, Entry>();
    for (const name of options.params ?? []) seen.set(name, { lexical: false, line: 0 });
    const declare = (name: string, lexical: boolean, loc: Loc): void => {
      const previous = seen.get(name);
      if (previous && (previous.lexical || lexical)) {
        const where = previous.line > 0 ? ` (first declared on line ${previous.line})` : " (it is a parameter)";
        warnings.push(
          warn("W203", loc, `\`${name}\` is declared twice in one scope${where}. JavaScript rejects a second \`let\` / \`const\` / \`function\` / \`import\` of the same name with a SyntaxError; Aktion keeps the later one.`),
        );
        return;
      }
      if (!previous) seen.set(name, { lexical, line: loc?.line ?? 0 });
    };
    for (const stmt of statements) {
      if (!isNode(stmt)) continue;
      const loc = stmt["loc"] as Loc;
      switch (stmt["kind"]) {
        case "Assignment":
          if (stmt["declaration"] !== undefined && typeof stmt["identifier"] === "string") {
            declare(bindingKey(stmt["identifier"], stmt["isState"]), stmt["declaration"] !== "var", loc);
          }
          break;
        case "DestructureStatement":
          if (stmt["declaration"] !== undefined) {
            for (const name of patternNames({ bindings: stmt["bindings"] })) declare(name, stmt["declaration"] !== "var", loc);
          }
          break;
        case "ComponentDeclaration":
        case "ActionDeclaration":
          // In a module a top-level function declaration is lexical; inside a function it is var-like.
          declare(String(stmt["name"]), options.moduleTop, loc);
          break;
        case "Import":
          for (const spec of (stmt["specifiers"] as Node[]) ?? []) declare(bindingKey(String(spec["local"]), spec["isState"]), true, loc);
          break;
        default:
          break;
      }
    }
  };
  const scopes = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const child of node) scopes(child);
      return;
    }
    if (!isNode(node)) return;
    const kind = node["kind"];
    if (kind === "Block") {
      scope(node["body"] as unknown[], { moduleTop: false });
    } else if (kind === "SwitchStatement") {
      const all = ((node["cases"] as Node[]) ?? []).flatMap((c) => (c["body"] as unknown[]) ?? []);
      scope(all, { moduleTop: false });
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === "loc" || key.endsWith("Comments")) continue;
      scopes(value);
    }
  };
  scope(program.statements, { moduleTop: true });
  scopes(program.statements);
  // A function's parameters share the scope of its body's top level.
  const withParams = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const child of node) withParams(child);
      return;
    }
    if (!isNode(node)) return;
    const kind = node["kind"];
    if ((kind === "ComponentDeclaration" || kind === "ActionDeclaration" || kind === "Lambda") && isNode(node["body"]) && node["body"]["kind"] === "Block") {
      const names = ((node["params"] as Node[]) ?? []).map((p) => String(p["name"] ?? "")).filter((n) => n !== "");
      const body = ((node["body"] as Node)["body"] as unknown[]) ?? [];
      for (const stmt of body) {
        if (isNode(stmt) && stmt["kind"] === "Assignment" && stmt["declaration"] !== undefined && stmt["declaration"] !== "var" && names.includes(String(stmt["identifier"])) && stmt["isState"] !== true) {
          warnings.push(
            warn("W203", stmt["loc"] as Loc, `\`${String(stmt["identifier"])}\` is declared twice in one scope (it is a parameter). JavaScript rejects a \`let\` / \`const\` with a parameter's name with a SyntaxError; Aktion keeps the later one.`),
          );
        }
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === "loc" || key.endsWith("Comments")) continue;
      withParams(value);
    }
  };
  withParams(program.statements);

  // ---- W206 legacy octal ------------------------------------------------------------
  const lines = source.split(/\r?\n/);
  for (const token of tokenize(source)) {
    if (token.type !== "Number") continue;
    const text = lines[token.line - 1]?.slice(token.column - 1) ?? "";
    const match = /^0[0-9]+/.exec(text);
    if (!match) continue;
    const digits = match[0];
    const asOctal = /^[0-7]+$/.test(digits) ? Number.parseInt(digits, 8) : undefined;
    const meaning = asOctal === undefined ? `JavaScript reads it as the decimal ${Number.parseInt(digits, 10)} only in sloppy mode` : `JavaScript reads it as the octal ${asOctal}, Aktion as the decimal ${Number.parseInt(digits, 10)}`;
    warnings.push(
      warn("W206", { line: token.line, column: token.column }, `\`${digits}\` is a legacy octal literal, a SyntaxError in a JavaScript module (${meaning}). Write \`0o${digits.slice(1)}\` for octal or drop the leading zero.`),
    );
  }

  return warnings;
}

const WRITE_BUILTINS: ReadonlySet<string> = new Set(["__rui_assign__", "__rui_prefix__", "__rui_postfix__"]);

/** True when the chain `a?.b.c` of an assignment target has an optional link anywhere. */
function hasOptionalLink(target: unknown): boolean {
  let current: unknown = target;
  while (isNode(current) && current["kind"] === "Member") {
    if (current["optional"] === true) return true;
    current = current["object"];
  }
  return false;
}
