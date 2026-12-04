/**
 * Call scopes — every user function, lambda, action and component call runs on
 * its own copy of the caller's block-local names, and the caller's names are
 * back exactly as they were when the call returns, however it returns.
 */

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, flush, render } from "../src/testing/index.js";

afterEach(cleanup);

async function text(program: string): Promise<string> {
  const screen = render(program);
  await flush();
  return screen.shadowRoot.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

describe("call scopes", () => {
  it("keeps a caller's local when a callee declares one of the same name", async () => {
    const out = await text(`
function inner(n) {
  const x = n * 2
  return x
}
function outer() {
  const x = 1
  const y = inner(5)
  return \`x=\${x} y=\${y}\`
}
$app(Text(outer()))
`);
    expect(out).toContain("x=1 y=10");
  });

  it("restores the caller's locals after a callee throws", async () => {
    const out = await text(`
function boom() {
  const x = 99
  throw "no"
}
function outer() {
  const x = 1
  let caught = "none"
  try {
    boom()
  } catch (e) {
    caught = e
  }
  return \`x=\${x} caught=\${caught}\`
}
$app(Text(outer()))
`);
    expect(out).toContain("x=1 caught=no");
  });

  it("gives a lambda the loop variable it captured, whatever the caller has bound by then", async () => {
    const out = await text(`
function make(items) {
  return items.map((item) => () => item * 10)
}
function outer() {
  const item = "outer"
  const fns = make([1, 2, 3])
  return \`\${fns.map((f) => f()).join(",")} item=\${item}\`
}
$app(Text(outer()))
`);
    expect(out).toContain("10,20,30 item=outer");
  });

  it("unwinds each frame of a recursive call", async () => {
    const out = await text(`
function fact(k) {
  const here = k
  return k <= 1 ? 1 : here * fact(k - 1)
}
function outer() {
  const n = 5
  return \`\${fact(5)} n=\${n}\`
}
$app(Text(outer()))
`);
    expect(out).toContain("120 n=5");
  });

  it("keeps component params out of the caller's scope", async () => {
    const out = await text(`
function Tag(label) {
  const x = label + "!"
  return Text(x)
}
function Page() {
  const x = "page"
  return Column([Tag("a"), Tag("b"), Text(x)])
}
$app(Page())
`);
    expect(out).toContain("a!");
    expect(out).toContain("b!");
    expect(out).toContain("page");
  });

  it("keeps a loop variable when a component called in the same row declares one of the same name", async () => {
    const out = await text(`
function Cell(v) {
  const item = "cell-" + v
  return Text(item)
}
function Page() {
  return Column([1, 2].map((item) => Row([Cell(item), Text("item=" + item)])))
}
$app(Page())
`);
    expect(out).toContain("cell-1");
    expect(out).toContain("item=1");
    expect(out).toContain("item=2");
    expect(out).not.toContain("item=cell-");
  });

  it("keeps a lambda's own bindings out of the next call of the same lambda", async () => {
    const out = await text(`
function outer() {
  const f = (n) => {
    const seen = typeof leak
    const leak = n
    return seen
  }
  return [f(1), f(2)].join(",")
}
$app(Text(outer()))
`);
    // An unbound name reads the same way on both calls, whatever the first call bound.
    expect(out).toContain("object,object");
  });

  it("keeps an action's locals out of the caller and out of its next call", async () => {
    const screen = render(`
$log = ""
action bump(n) {
  const seen = typeof leak
  const leak = n
  $log = $log + seen + ";"
}
function run() {
  const leak = "caller"
  bump(1)
  bump(2)
  $log = $log + "caller=" + leak
}
$app(Column([Button("go", {onClick: () => run()}), Text($log)]))
`);
    await flush();
    await screen.user.click(screen.getByText("go"));
    await flush();
    const out = screen.shadowRoot.textContent ?? "";
    expect(out).toContain("caller=caller");
    expect(out).not.toContain("number;");
  });

  it("keeps a caller's local after it calls a function passed in as a callback", async () => {
    const out = await text(`
function noop() { return 1 }
function run(cb) { const x = "kept"; cb(); return \`x=\${x}\` }
$app(Text(run(noop)))
`);
    expect(out).toContain("x=kept");
  });

  it("does not let a component's parameter shadow a global for the next component", async () => {
    const out = await text(`
const title = "global"
function A(title) { return Text(title) }
function B() { return Text(\`b=\${title}\`) }
$app(Column([A("a-param"), B()]))
`);
    expect(out).toContain("a-param");
    expect(out).toContain("b=global");
  });

  it("gives each call of a lambda its own scope, so a binding of one call is gone in the next", async () => {
    const out = await text(`
function page() {
  const g = (first) => {
    if (first) { var mark = "set" }
    return typeof mark === "undefined" ? "clean" : mark
  }
  return g(true) + "," + g(false)
}
$app(Text(page()))
`);
    expect(out).not.toContain(",set");
  });
});
