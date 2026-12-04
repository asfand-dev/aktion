/**
 * `morphChildren` reconciles a parent's children against a fresh tree, reusing
 * keyed (`id` / `data-rui-key`) elements across positions and dropping whatever
 * the fresh tree no longer has.
 */
import { describe, expect, it } from "vitest";
import { morphChildren } from "../src/renderer/morph.js";

/** Build `<div>` whose children come from a compact spec: `"k:a"` is a keyed `<p id=a>`, `"p:x"` an unkeyed `<p>`, anything else an unkeyed `<span>`. */
function tree(...spec: string[]): HTMLElement {
  const root = document.createElement("div");
  for (const item of spec) {
    const el = document.createElement(item.startsWith("k:") || item.startsWith("p:") ? "p" : "span");
    if (item.startsWith("p:")) {
      el.textContent = item.slice(2);
    } else if (item.startsWith("k:")) {
      el.id = item.slice(2);
      el.textContent = item.slice(2);
    } else {
      el.textContent = item;
    }
    root.append(el);
  }
  return root;
}

function fragment(...spec: string[]): DocumentFragment {
  const frag = document.createDocumentFragment();
  frag.append(...tree(...spec).childNodes);
  return frag;
}

const shape = (root: Element): string[] => [...root.children].map((c) => (c.id ? `k:${c.id}` : (c.textContent ?? "")));

describe("morphChildren", () => {
  it("drops a keyed child when an unkeyed one arrives in its place", () => {
    const root = tree("k:a", "tail");
    morphChildren(root, fragment("x"));
    expect(shape(root)).toEqual(["x"]);
  });

  it("drops every keyed child that is left over, in any position", () => {
    const root = tree("u", "k:a", "k:b", "v");
    morphChildren(root, fragment("u", "v"));
    expect(shape(root)).toEqual(["u", "v"]);
  });

  it("parks a keyed child that a later slot still wants", () => {
    const root = tree("k:a", "k:b");
    const [a, b] = [root.children[0], root.children[1]];
    morphChildren(root, fragment("x", "k:a", "k:b"));
    expect(shape(root)).toEqual(["x", "k:a", "k:b"]);
    expect(root.children[1]).toBe(a);
    expect(root.children[2]).toBe(b);
  });

  it("keeps the identity of keyed children across a reorder", () => {
    const root = tree("k:a", "k:b", "k:c");
    const [a, b, c] = [...root.children];
    morphChildren(root, fragment("k:c", "k:a", "k:b"));
    expect([...root.children]).toEqual([c, a, b]);
  });

  it("removes surplus children at the end, keyed or not", () => {
    const root = tree("one", "two", "k:z");
    const first = root.children[0];
    morphChildren(root, fragment("one"));
    expect([...root.children]).toEqual([first]);
  });

  it("appends children when the parent is empty or runs out", () => {
    const root = tree();
    morphChildren(root, fragment("a", "k:b", "c"));
    expect(shape(root)).toEqual(["a", "k:b", "c"]);
    morphChildren(root, fragment("a", "k:b", "c", "d"));
    expect(shape(root)).toEqual(["a", "k:b", "c", "d"]);
  });

  it("reuses an unkeyed element of the same tag and patches its text", () => {
    const root = tree("one", "two");
    const [one, two] = [...root.children];
    morphChildren(root, fragment("uno", "dos"));
    expect([...root.children]).toEqual([one, two]);
    expect(shape(root)).toEqual(["uno", "dos"]);
  });

  it("carries on after a tag replacement in the middle of the list", () => {
    const root = tree("a", "b", "c");
    const b = root.children[1];
    morphChildren(root, fragment("p:x", "b"));
    expect([...root.children].map((c) => `${c.tagName}:${c.textContent}`)).toEqual(["P:x", "SPAN:b"]);
    expect(root.children[1]).toBe(b);
  });

  it("replaces a node of another tag and goes on to patch the sibling after it", () => {
    const root = tree("a", "b", "c");
    morphChildren(root, fragment("a", "p:x", "c2"));
    expect([...root.children].map((c) => `${c.tagName}:${c.textContent}`)).toEqual(["SPAN:a", "P:x", "SPAN:c2"]);
  });
});
