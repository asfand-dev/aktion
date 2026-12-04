/**
 * Text queries (`getByText` and friends) share each element's computed text
 * within one query. The answers must be what a fresh computation gives, and
 * nothing may be remembered between queries.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, flush, render } from "../src/testing/index.js";

afterEach(() => cleanup());

describe("text queries with a per-query memo", () => {
  it("finds the innermost element whose combined text matches", async () => {
    const screen = render(`$app(Column([Row([Text("Hello"), Text("World")]), Text("Hello World")]))`);
    await flush();
    const hits = screen.getAllByText("Hello World");
    expect(hits.length).toBeGreaterThan(0);
    expect(screen.getByText("Hello")).toBeTruthy();
    expect(screen.getByText("World")).toBeTruthy();
    expect(screen.queryByText("Hello Wor")).toBeNull();
    expect(screen.queryAllByText("Hello Wor", { exact: false }).length).toBeGreaterThan(0);
  });

  it("does not read text from style or other non-content elements", async () => {
    const screen = render(`$app(Text("visible"))`);
    await flush();
    const host = screen.shadowRoot.firstElementChild!;
    const style = document.createElement("style");
    style.textContent = "zz-hidden-rule { color: red }";
    host.append(style);
    expect(screen.queryByText("zz-hidden-rule", { exact: false })).toBeNull();
    expect(screen.queryByText("visible")).not.toBeNull();
  });

  it("sees the DOM as it is at each query, not as it was at the last one", async () => {
    const screen = render(`$n = 0\n$app(Button("count " + $n, {onClick: () => $n = $n + 1}))`);
    await flush();
    expect(screen.queryByText("count 0")).not.toBeNull();
    expect(screen.queryByText("count 1")).toBeNull();
    await screen.user.click(screen.getByText("count 0"));
    await flush();
    expect(screen.queryByText("count 0")).toBeNull();
    expect(screen.queryByText("count 1")).not.toBeNull();
  });

  it("computes a parent's text from all of its children, not from the last one it saw", async () => {
    const screen = render(`$app(Column([Row([Text("alpha"), Text("beta")]), Text("gamma")]))`);
    await flush();
    const row = screen.getByText("alphabeta", { exact: false });
    expect(row).toBeTruthy();
    expect(screen.queryAllByText("alphabeta").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("alphabetagamma").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("beta").length).toBe(1);
    expect(screen.queryAllByText("gamma").length).toBe(1);
  });
});
