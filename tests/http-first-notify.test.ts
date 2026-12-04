/**
 * A new `$http` / `$query` resource is born in the "loading" state, so the
 * evaluation that creates it already shows what a re-render would show. It must
 * not ask for another render when its first request starts; every later request
 * and every settle still does.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, flush, render } from "../src/testing/index.js";
import { createHttpResource, createQueryResource } from "../src/runtime/http.js";
import type { EvaluationContext } from "../src/runtime/evaluator.js";

afterEach(() => cleanup());

interface Probe {
  ctx: EvaluationContext;
  notifies: () => number;
  requests: () => number;
}

function probe(respond: () => Promise<{ status: number; headers: Record<string, string>; body: unknown }>): Probe {
  let notifies = 0;
  let requests = 0;
  const ctx = {
    notify() { notifies += 1; },
    queryCache: new Map(),
    disposers: [] as Array<() => void>,
    http: {
      resolveUrl: (url: string) => url,
      request: () => { requests += 1; return respond(); },
    },
  } as unknown as EvaluationContext;
  return { ctx, notifies: () => notifies, requests: () => requests };
}

const ok = async () => ({ status: 200, headers: {}, body: { n: 1 } });
const tick = () => new Promise((resolve) => { setTimeout(resolve, 0); });

describe("first request of a new resource", () => {
  it("$http: the bag is loading and nothing is notified until the request settles", async () => {
    const p = probe(ok);
    const resource = createHttpResource({ url: "/a" }, p.ctx);
    expect(resource.state).toBe("loading");
    expect(resource.loading).toBe(true);
    expect(p.notifies()).toBe(0);
    await tick();
    expect(p.requests()).toBe(1);
    expect(resource.state).toBe("data");
    expect(p.notifies()).toBe(1);
  });

  it("$http: a refetch notifies when it starts and when it settles", async () => {
    const p = probe(ok);
    const resource = createHttpResource({ url: "/a" }, p.ctx);
    await tick();
    expect(p.notifies()).toBe(1);
    const done = resource.refetch();
    expect(resource.state).toBe("stale");
    expect(p.notifies()).toBe(2);
    await done;
    expect(p.notifies()).toBe(3);
  });

  it("$http: a failed first request still notifies once, with the error", async () => {
    const p = probe(() => Promise.reject(new Error("offline")));
    const resource = createHttpResource({ url: "/a" }, p.ctx);
    expect(p.notifies()).toBe(0);
    await tick();
    expect(resource.state).toBe("error");
    expect(p.notifies()).toBe(1);
  });

  it("$http: without an http runtime the error is notified straight away", () => {
    const p = probe(ok);
    const bare = { ...p.ctx, http: undefined } as unknown as EvaluationContext;
    let notifies = 0;
    bare.notify = () => { notifies += 1; };
    const resource = createHttpResource({ url: "/a" }, bare);
    expect(resource.state).toBe("error");
    expect(notifies).toBe(1);
  });

  it("$query: a new query notifies once, when it settles", async () => {
    const p = probe(ok);
    const resource = createQueryResource({ url: "/q", key: "q1" }, p.ctx);
    expect(resource.state).toBe("loading");
    expect(p.notifies()).toBe(0);
    await tick();
    expect(resource.state).toBe("data");
    expect(p.notifies()).toBe(1);
  });
});

describe("a program with a new $http resource", () => {
  it("still ends on the data without the extra render", async () => {
    const screen = render(
      `$r = $http({url: "/slow"})\n$app(Text($r.loading ? "loading" : "n=" + $r.data.n))`,
      { fetch: () => ({ json: { n: 7 } }) },
    );
    await flush();
    expect(screen.shadowRoot.textContent).toContain("n=7");
  });
});
