/**
 * A deep copy of a compile result. An AST is plain data, and a hand-rolled copy
 * of plain data is several times faster than `structuredClone`, which dominated
 * a measured probe-heavy test run. Anything that is not plain data (a Map, a
 * function, an array with named properties or holes, an own `__proto__` key) or
 * that shares a node between two parents (which `structuredClone` preserves as
 * one node) falls back to `structuredClone`, which throws for what it cannot
 * copy.
 */
export declare function copyTree<T>(value: T): T;
