/**
 * Minimal DOM reconciler ("morph").
 *
 * The renderer used to discard the whole subtree on every state change and
 * recreate it from scratch (`replaceChildren(newTree)`). That works for static
 * UIs but destroys any state the browser owns on the live DOM:
 *
 *   - text-input value, selection, IME composition
 *   - scroll position of a long list
 *   - <details>.open after the user clicked the summary
 *   - focus on a typed input (email/number/url, where setSelectionRange
 *     throws and the cursor jumps to the start)
 *
 * `morphChildren(container, newRoot)` walks the live DOM in parallel with the
 * freshly-rendered DOM, keeps as many existing nodes as possible, and only
 * patches what changed. The result is a React-like reconciliation pass that
 * keeps form fields stable while still letting the renderer rebuild the
 * tree every tick.
 *
 * Two contracts the rest of the runtime relies on:
 *
 *   1. Event handlers are attached as DOM properties (`el.onclick = fn`)
 *      rather than via `addEventListener`. This lets the morph copy the
 *      fresh closure (`newEl.onclick`) onto the kept node (`oldEl.onclick`)
 *      without leaking the previous listener.
 *   2. Components that own UI state across re-renders (e.g. `Tabs` active
 *      pane) use `helpers.useInstanceState(...)`. The morph just reuses
 *      the existing DOM; whatever attribute values land in the fresh tree
 *      are the ones that get applied.
 */

// Every event-handler property that a component might assign with
// `el.onX = fn`. The morph copies these from the freshly-rendered node onto
// the kept node so the closure stays current across re-renders. A handler
// type that is missing here keeps its STALE closure forever once the node is
// reused — so this list has to track every `on*` property the renderer or a
// library component actually sets (e.g. `VirtualList` sets `onscroll`,
// `ContextMenu` sets `oncontextmenu`). Listing extra entries is harmless:
// for an event nobody wired up, both sides read `null` and the sync is a
// no-op.
const EVENT_PROPS = [
  // Pointer / click
  "onclick",
  "ondblclick",
  "oncontextmenu",
  "onmousedown",
  "onmouseup",
  "onmousemove",
  "onmouseenter",
  "onmouseleave",
  "onmouseover",
  "onmouseout",
  "onpointerdown",
  "onpointerup",
  "onpointermove",
  "onpointerenter",
  "onpointerleave",
  "onpointercancel",
  // Scroll / wheel
  "onscroll",
  "onwheel",
  // Drag & drop
  "ondrag",
  "ondragstart",
  "ondragend",
  "ondragenter",
  "ondragleave",
  "ondragover",
  "ondrop",
  // Touch
  "ontouchstart",
  "ontouchmove",
  "ontouchend",
  "ontouchcancel",
  // Form / input
  "oninput",
  "onchange",
  "onsubmit",
  "onreset",
  "oninvalid",
  "ontoggle",
  // Keyboard
  "onkeydown",
  "onkeyup",
  "onkeypress",
  // Focus
  "onfocus",
  "onblur",
  // Animation / transition lifecycle (self-cleaning decorations, exit hooks)
  "onanimationend",
  "ontransitionend",
  // Media / misc
  "onerror",
  // Media playback and resource loading. These were missing, so a handler
  // assigned by AudioPlayer / VideoPlayer / Image / Gallery / FileUpload was
  // dropped the first time the reconciler kept its node — the player stopped
  // reflecting play/pause state, and an image's load/decode hook never fired
  // again. Diffed the whole list against every `.onX =` assignment in
  // src/library/components to find them.
  "onload",
  "onplay",
  "onpause",
  "onended",
] as const;

type EventHandlerKey = (typeof EVENT_PROPS)[number];

/**
 * Patch `container` so its children match `newRoot`. `newRoot` can be a
 * `DocumentFragment` (treated as a sibling list) or a single node (treated
 * as the sole child).
 */
export function morphChildren(container: Element, newRoot: Node): void {
  const newChildren: Node[] =
    newRoot.nodeType === Node.DOCUMENT_FRAGMENT_NODE
      ? childrenOf(newRoot)
      : [newRoot];
  reconcileChildren(container, newChildren);
}

/**
 * Reconcile a single live node against its freshly-rendered counterpart.
 * Returns the resulting node (either the patched `oldNode` or a freshly
 * inserted `newNode`).
 */
export function morphNode(oldNode: Node, newNode: Node): Node {
  if (oldNode === newNode) return oldNode;
  if (oldNode.nodeType !== newNode.nodeType) {
    return replaceNode(oldNode, newNode);
  }
  if (oldNode.nodeType === Node.TEXT_NODE) {
    if (oldNode.textContent !== newNode.textContent) {
      oldNode.textContent = newNode.textContent;
    }
    return oldNode;
  }
  if (oldNode.nodeType !== Node.ELEMENT_NODE) {
    return oldNode;
  }
  const oldEl = oldNode as Element;
  const newEl = newNode as Element;
  if (oldEl.tagName !== newEl.tagName) {
    return replaceNode(oldEl, newEl);
  }
  patchElement(oldEl, newEl);
  return oldEl;
}

function replaceNode(oldNode: Node, newNode: Node): Node {
  oldNode.parentNode?.replaceChild(newNode, oldNode);
  return newNode;
}

function patchElement(oldEl: Element, newEl: Element): void {
  // Preserved subtrees (`data-rui-preserve`) are owned by imperative code —
  // a third-party widget mounted via `Mount(...)`, a hydrated web component,
  // a chart / map / editor instance. The reconciler must keep the live node
  // and NEVER touch its children (which the widget created and manages) or
  // its form state. We still push Aktion-owned attribute changes additively
  // (so a reactive `sx` / `class` / attribute update reaches the host) and
  // keep event handlers current, but we never remove attributes the widget
  // may have reflected onto itself.
  if (oldEl.hasAttribute("data-rui-preserve") || newEl.hasAttribute("data-rui-preserve")) {
    syncAttributesAdditive(oldEl, newEl);
    syncEventHandlers(oldEl, newEl);
    return;
  }
  syncAttributes(oldEl, newEl);
  syncEventHandlers(oldEl, newEl);
  // A <select>'s intended value has to be read BEFORE its children are
  // reconciled, and cannot be read from `newEl` afterwards.
  //
  // `reconcileChildren` MOVES surplus nodes out of the fresh tree into the live
  // one (`parent.appendChild(newChild)`), so a freshly-rendered <select> whose
  // option list is LONGER than the live one loses the tail of its own options —
  // and with them its selectedness, whenever the selected option was in that
  // tail. A single-line <select> with nothing selected reports its FIRST option,
  // so `newEl.value` then reads as a value the render never asked for, and
  // `syncFormState` faithfully applies it to the live control.
  //
  // Concretely: a picker showing four locations, the fourth selected, re-rendered
  // with nine — the render asks for the fourth, the live control ends up showing
  // the first, and the program's state still holds the fourth. A control showing
  // one thing over a form that submits another.
  const desiredSelectValue = oldEl instanceof HTMLSelectElement && newEl instanceof HTMLSelectElement
    ? newEl.value
    : null;
  // Reconcile children FIRST so that <select>.value can resolve against
  // its freshly-patched <option>s, and so descendant inputs are stable
  // before we apply any parent-level form-state updates.
  reconcileChildren(oldEl, childrenOf(newEl));
  syncFormState(oldEl, newEl, desiredSelectValue);
}

/**
 * Additive attribute sync for preserved nodes: apply new / changed
 * attributes from the freshly-rendered node, but never remove attributes
 * that the live node carries and the fresh one omits. This lets Aktion
 * update the host element (class / inline `sx` styles / data-*) while
 * leaving any attributes the imperative widget reflected onto itself
 * untouched.
 */
/**
 * Attributes owned by the floating layer (library/floating.ts) rather than by a
 * component's render output, for as long as a panel is promoted.
 *
 * `floating.ts` writes `popover` (top-layer promotion), measured coordinates in
 * `style`, and the collision-resolved side in `data-floating-side`. None of that
 * appears in the freshly-rendered tree, so the strip pass below would remove all
 * three on the next re-render — un-promoting an open dropdown out of the top
 * layer and dropping it back into the clipping ancestor it was rescued from.
 *
 * `data-floating-side` doubles as the "currently promoted" sentinel: the
 * floating layer adds it on open and removes it on close, and on close it also
 * restores the element's original `style` attribute, so ownership returns to the
 * render output automatically.
 */
const FLOATING_OWNED_ATTRS = new Set(["popover", "style", "data-floating-side"]);

const isFloatingPromoted = (el: Element): boolean => el.hasAttribute("data-floating-side");

function syncAttributesAdditive(oldEl: Element, newEl: Element): void {
  const promoted = isFloatingPromoted(oldEl);
  const newAttrs = newEl.attributes;
  for (let i = 0; i < newAttrs.length; i += 1) {
    const attr = newAttrs[i]!;
    if (promoted && FLOATING_OWNED_ATTRS.has(attr.name)) continue;
    if (oldEl.getAttribute(attr.name) !== attr.value) {
      oldEl.setAttribute(attr.name, attr.value);
    }
  }
}

function syncAttributes(oldEl: Element, newEl: Element): void {
  const promoted = isFloatingPromoted(oldEl);
  const oldAttrs = oldEl.attributes;
  for (let i = oldAttrs.length - 1; i >= 0; i -= 1) {
    const attr = oldAttrs[i]!;
    if (newEl.hasAttribute(attr.name)) continue;
    // Keep an open floating panel promoted and positioned — see
    // FLOATING_OWNED_ATTRS above.
    if (promoted && FLOATING_OWNED_ATTRS.has(attr.name)) continue;
    // `<details>.open` is user-toggleable. Never strip it just because the
    // fresh render didn't emit it (it usually never does — the LLM only
    // sets the initial value via the `open` prop).
    if (attr.name === "open" && oldEl.tagName === "DETAILS") continue;
    // A <canvas> drawing buffer (width/height) may be sized after mount by
    // the component that owns it (e.g. Backdrop's particle engine measures
    // its container). Removing the attribute would reset the buffer to
    // 300×150 AND erase the bitmap, so the dimensions are element-owned
    // state unless the fresh render explicitly sets different ones.
    if (oldEl.tagName === "CANVAS" && (attr.name === "width" || attr.name === "height")) continue;
    oldEl.removeAttribute(attr.name);
  }
  const newAttrs = newEl.attributes;
  for (let i = 0; i < newAttrs.length; i += 1) {
    const attr = newAttrs[i]!;
    // A promoted panel's `style` holds its measured viewport coordinates; the
    // fresh render's `style` (usually absent or a static width) must not
    // overwrite them or the panel jumps to the wrong place mid-interaction.
    if (promoted && FLOATING_OWNED_ATTRS.has(attr.name)) continue;
    if (oldEl.getAttribute(attr.name) !== attr.value) {
      oldEl.setAttribute(attr.name, attr.value);
    }
  }
}

function syncEventHandlers(oldEl: Element, newEl: Element): void {
  // Property-based events (e.g. `el.onclick = fn`) are copied verbatim from
  // the freshly-rendered node onto the kept node so the closure captures
  // the latest props / actions. Listeners registered via addEventListener
  // are not transferable — see this module's header.
  for (const key of EVENT_PROPS) {
    const fresh = (newEl as unknown as Record<EventHandlerKey, unknown>)[key];
    const current = (oldEl as unknown as Record<EventHandlerKey, unknown>)[key];
    if (fresh === current) continue;
    (oldEl as unknown as Record<EventHandlerKey, unknown>)[key] = (fresh ?? null) as unknown;
  }
}

/**
 * @param desiredSelectValue - The `<select>` value the fresh render asked for,
 * captured before `reconcileChildren` could steal the options that carried it.
 * `null` for anything that is not a select-to-select patch.
 */
function syncFormState(oldEl: Element, newEl: Element, desiredSelectValue: string | null): void {
  if (oldEl instanceof HTMLInputElement && newEl instanceof HTMLInputElement) {
    syncInput(oldEl, newEl);
    return;
  }
  if (oldEl instanceof HTMLTextAreaElement && newEl instanceof HTMLTextAreaElement) {
    syncTextArea(oldEl, newEl);
    return;
  }
  if (oldEl instanceof HTMLSelectElement && newEl instanceof HTMLSelectElement) {
    // Same rule as inputs: the value-difference check keeps user selection
    // intact (state mirrors the DOM after a `change`), so this only fires for
    // a programmatic value change, which must apply even when focused.
    const desired = desiredSelectValue ?? newEl.value;
    if (oldEl.value !== desired) {
      oldEl.value = desired;
    }
    return;
  }
  // <details>.open is intentionally treated as user-owned state — see the
  // attribute pass above; the property never gets touched here.
}

function syncInput(oldEl: HTMLInputElement, newEl: HTMLInputElement): void {
  // A file input's FileList is user-owned and cannot be assigned. Writing "" to
  // `value` is the one assignment the platform *does* allow, and it empties the
  // selection — so the generic value sync below silently destroyed the user's
  // chosen file on the next re-render. Never touch a file input.
  if (oldEl.type === "file") return;

  if (oldEl.type === "checkbox" || oldEl.type === "radio") {
    // `data-checked` is the render CLAIMING ownership of the checked state, and
    // it is honoured in BOTH directions — including "false".
    //
    // It exists because a boolean attribute cannot express the difference
    // between "not asserting" and "asserting off": both are an absent
    // `checked`. The lenient path below therefore read a controlled switch
    // turning OFF as "leave the user's toggle alone", so `oldEl.checked` stayed
    // true, `:checked` kept matching, and the thumb stayed on while the label
    // beside it already said Disabled. Turning ON worked — `checked=""` is
    // present and applied — so the defect was one-directional and easy to miss.
    //
    // Same contract as `value` below (an attribute that is PRESENT is a
    // deliberate assertion), and the same reason `Checkbox` already carries
    // `data-indeterminate`: the property is what the browser paints, the
    // attribute is what survives a morph pass.
    const asserted = newEl.getAttribute("data-checked");
    if (asserted !== null) {
      const owned = asserted === "true";
      if (oldEl.checked !== owned) {
        oldEl.checked = owned;
      }
      return;
    }
    // Only sync when the render actually asserts a checked state. Without this
    // guard an uncontrolled checkbox (no `checked` prop) resolved to
    // `desired === false` on every re-render and silently un-ticked itself.
    if (!newEl.hasAttribute("checked") && !newEl.checked) return;
    const desired = newEl.hasAttribute("checked") || newEl.checked;
    if (oldEl.checked !== desired) {
      oldEl.checked = desired;
    }
    return;
  }
  // Reflect the bound value into the live DOM. The value-difference guard
  // below is what keeps live typing intact: during normal two-way binding the
  // state mirrors the DOM, so `oldEl.value === desired` and this is a no-op —
  // we never clobber an in-flight keystroke or IME composition. The guard
  // only fires when the program changed the bound value to something the DOM
  // does NOT already hold (a clear-after-submit, a controlled transform, …),
  // which must be applied even while the field is focused. (On macOS, clicking
  // a button does not blur the input, so a focus-gated sync would silently
  // drop a programmatic `$input = ""`.)
  //
  // The guard alone was not enough, though. A component with no `value` prop
  // still rendered `value=""`, so `desired` was "" and every re-render — from
  // *any* state change anywhere in the app — wiped whatever the user had typed.
  // That affected 18 components (Input, TextArea, Select, Checkbox, SearchBar,
  // Slider, NumberInput, DatePicker, TagInput, PinInput, …): an onChange-only
  // field cleared itself on every keystroke.
  //
  // The contract is now: **an absent `value` attribute means the render is not
  // asserting a value**, so the live DOM value is left alone; an attribute that
  // is present (including `value=""`) is a deliberate assertion and is applied.
  // Components must therefore pass `null`, not `""`, for an unset value — `el()`
  // skips null attributes. See `valueAttr()` in library/utils.ts.
  if (!newEl.hasAttribute("value")) return;
  const desired = newEl.getAttribute("value") ?? "";
  if (oldEl.value !== desired) {
    assignValuePreservingCaret(oldEl, desired);
  }
}

function syncTextArea(oldEl: HTMLTextAreaElement, newEl: HTMLTextAreaElement): void {
  const desired = newEl.value ?? newEl.textContent ?? "";
  if (oldEl.value !== desired) {
    assignValuePreservingCaret(oldEl, desired);
  }
}

/**
 * Write `desired` into a text field, preserving the caret / selection when the
 * field is focused so a programmatic value change doesn't bounce the cursor to
 * the end. When the field isn't focused the assignment is a plain write.
 *
 * The caret heuristic keeps the cursor at the end when it was already there
 * (the common case while typing or after a clear → end of an empty string),
 * and otherwise clamps the previous offsets into the new length so a
 * controlled transform (e.g. uppercasing as you type) keeps a sensible
 * position instead of jumping.
 */
function assignValuePreservingCaret(
  el: HTMLInputElement | HTMLTextAreaElement,
  desired: string,
): void {
  if (!isFocused(el)) {
    el.value = desired;
    return;
  }
  let start: number | null = null;
  let end: number | null = null;
  try {
    start = el.selectionStart;
    end = el.selectionEnd;
  } catch {
    // Some input types (number/email/url/…) throw when reading selection.
  }
  const prevLen = el.value.length;
  el.value = desired;
  if (start == null || end == null) return;
  const atEnd = start >= prevLen && end >= prevLen;
  const nextStart = atEnd ? desired.length : Math.min(start, desired.length);
  const nextEnd = atEnd ? desired.length : Math.min(end, desired.length);
  try {
    el.setSelectionRange(nextStart, nextEnd);
  } catch {
    // Selection unsupported for this input type; the value was still applied.
  }
}

function isFocused(el: Element): boolean {
  const root = el.getRootNode();
  if (root instanceof ShadowRoot || root instanceof Document) {
    return root.activeElement === el;
  }
  return el.ownerDocument?.activeElement === el;
}

/**
 * Snapshot a node's children by walking the sibling chain.
 *
 * `node.childNodes` is a live `NodeList` that jsdom (what most consumer test
 * suites use) serves through a `Proxy`: every `[i]` and `.length` goes through a
 * validity check and the property-descriptor trap, which dominated the morph
 * pass in a measured profile. `firstChild` / `nextSibling` are plain impl reads.
 */
function childrenOf(node: Node): Node[] {
  const out: Node[] = [];
  for (let child = node.firstChild; child; child = child.nextSibling) out.push(child);
  return out;
}

function reconcileChildren(parent: Element, newChildren: Node[]): void {
  // Index live keyed elements so we can reuse them even when a sibling
  // shifts position (e.g. the LLM reorders a list).
  const keyedOld = new Map<string, Element>();
  for (let child = parent.firstChild; child; child = child.nextSibling) {
    const key = keyFor(child);
    if (key) keyedOld.set(key, child as Element);
  }

  // `live` is the node currently at the cursor slot (null past the end). It is
  // re-derived from the node that now occupies the previous slot, so no
  // positional `childNodes[i]` lookup is needed.
  let live: Node | null = parent.firstChild;
  for (const newChild of newChildren) {
    const newKey = keyFor(newChild);

    if (newKey && keyedOld.has(newKey)) {
      const matched = keyedOld.get(newKey)!;
      keyedOld.delete(newKey);
      if (matched !== live) {
        parent.insertBefore(matched, live);
      }
      live = morphNode(matched, newChild).nextSibling;
      continue;
    }

    if (!live) {
      parent.appendChild(newChild);
      live = null;
      continue;
    }

    const liveKey = keyFor(live);
    if (liveKey && (!newKey || liveKey !== newKey)) {
      // The live child is keyed and we still need it for a later slot.
      // Park it: insert the new (unkeyed) child before it.
      parent.insertBefore(newChild, live);
      continue;
    }

    live = morphNode(live, newChild).nextSibling;
  }

  // Drop any leftover live children that the new tree no longer wants —
  // including keyed ones that were never reclaimed.
  while (live) {
    const next: Node | null = live.nextSibling;
    parent.removeChild(live);
    live = next;
  }
}

function keyFor(node: Node): string | null {
  if (node.nodeType !== Node.ELEMENT_NODE) return null;
  const el = node as Element;
  if (el.id) return `#${el.id}`;
  const dataKey = el.getAttribute("data-rui-key");
  if (dataKey) return `@${dataKey}`;
  return null;
}
