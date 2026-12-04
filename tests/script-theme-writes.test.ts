/**
 * An in-script `$theme({...})` writes only the token variables that changed
 * since the last render. Everything else that rewrites the host's variables
 * (a theme attribute, `setTheme`, a DevTools edit) must make the next render
 * write the script's tokens again.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, flush, render } from "../src/testing/index.js";
import { getDevtoolsHook, installDevtoolsHook } from "../src/devtools/hook.js";

afterEach(() => cleanup());

const style = (el: Element, name: string) => (el as HTMLElement).style.getPropertyValue(name);
const PRIMARY = "--rui-color-primary";
const BUTTON_RADIUS = "--rui-radius-button";

describe("in-script $theme writes only what changed", () => {
  it("follows a token that changes between renders, and drops one that disappears", async () => {
    const screen = render(
      `$dark = false\n$theme($dark ? {colors: {primary: "#111"}, radius: {button: "2px"}} : {colors: {primary: "#eee"}})\n$app(Button("t", {onClick: () => $dark = !$dark}))`,
    );
    await flush();
    const host = screen.container as HTMLElement;
    expect(style(host, PRIMARY)).toBe("#eee");
    expect(style(host, BUTTON_RADIUS)).not.toBe("2px");
    await screen.user.click(screen.getByText("t"));
    await flush();
    expect(style(host, PRIMARY)).toBe("#111");
    expect(style(host, BUTTON_RADIUS)).toBe("2px");
    await screen.user.click(screen.getByText("t"));
    await flush();
    expect(style(host, PRIMARY)).toBe("#eee");
    // A token the declaration drops loses its inline variable, as it did before the diffing.
    expect(style(host, BUTTON_RADIUS)).toBe("");
  });

  it("re-applies the override after setTheme replaces the base theme", async () => {
    const screen = render(`$theme({colors: {primary: "#abcdef"}})\n$app(Text("x"))`);
    await flush();
    const host = screen.container as HTMLElement & { setTheme(theme: string): void };
    expect(style(host, PRIMARY)).toBe("#abcdef");
    host.setTheme("dark");
    await flush();
    expect(style(host, PRIMARY)).toBe("#abcdef");
  });

  it("re-applies the override on the next render after the theme attribute changes", async () => {
    const screen = render(
      `$theme({colors: {primary: "#abcdef"}})\n$n = 0\n$app(Button("go " + $n, {onClick: () => $n = $n + 1}))`,
    );
    await flush();
    const host = screen.container as HTMLElement;
    expect(style(host, PRIMARY)).toBe("#abcdef");
    host.setAttribute("theme", "dark");
    await flush();
    expect(host.getAttribute("theme")).toBe("dark");
    // The attribute rewrites the variables without scheduling a render of its own; the next render must write the script's token again.
    await screen.user.click(screen.getByText("go 0"));
    await flush();
    expect(style(host, PRIMARY)).toBe("#abcdef");
    host.setAttribute("theme", "light");
    await screen.user.click(screen.getByText("go 1"));
    await flush();
    expect(style(host, PRIMARY)).toBe("#abcdef");
  });

  it("lets the script win again after a DevTools token edit of the same token", async () => {
    installDevtoolsHook();
    const screen = render(`$theme({colors: {primary: "#abcdef"}})\n$app(Text("x"))`);
    await flush();
    const app = [...getDevtoolsHook()!.apps.values()].pop()!;
    app.setThemeTokens!({ colorPrimary: "rgb(1, 2, 3)" });
    await flush();
    expect(style(screen.container, PRIMARY)).toBe("#abcdef");
  });
});
