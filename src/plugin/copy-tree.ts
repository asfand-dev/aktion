/** Thrown by {@link copyPlain} for anything it cannot copy faithfully. */
class NotPlain extends Error {}

function copyPlain(value: unknown, seen: Set<object>): unknown {
  // `structuredClone` throws for a function or a symbol; sharing one by reference would hide that.
  if (typeof value === "function" || typeof value === "symbol") throw new NotPlain();
  if (value === null || typeof value !== "object") return value;
  if (seen.has(value)) throw new NotPlain();
  seen.add(value);
  if (Array.isArray(value)) {
    // Extra own keys (named properties, holes) would be dropped by an index loop.
    if (Object.keys(value).length !== value.length) throw new NotPlain();
    const out = new Array<unknown>(value.length);
    for (let i = 0; i < value.length; i += 1) out[i] = copyPlain(value[i], seen);
    return out;
  }
  const proto = Object.getPrototypeOf(value) as unknown;
  if (proto !== Object.prototype && proto !== null) throw new NotPlain();
  const out: Record<string, unknown> = {};
  const source = value as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    // Assigning an own "__proto__" key would swap the copy's prototype instead of copying the key.
    if (key === "__proto__") throw new NotPlain();
    out[key] = copyPlain(source[key], seen);
  }
  return out;
}

/**
 * A deep copy of a compile result. An AST is plain data, and a hand-rolled copy
 * of plain data is several times faster than `structuredClone`, which dominated
 * a measured probe-heavy test run. Anything that is not plain data (a Map, a
 * function, an array with named properties or holes, an own `__proto__` key) or
 * that shares a node between two parents (which `structuredClone` preserves as
 * one node) falls back to `structuredClone`, which throws for what it cannot
 * copy.
 */
export function copyTree<T>(value: T): T {
  try {
    return copyPlain(value, new Set()) as T;
  } catch (error) {
    if (!(error instanceof NotPlain)) throw error;
    return structuredClone(value);
  }
}
