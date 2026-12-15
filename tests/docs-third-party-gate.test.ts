/**
 * The docs site's third-party content gate (`docs/assets/third-party.js`).
 *
 * The gate is the site's consent mechanism: without a saved, unexpired consent
 * it adds a Content-Security-Policy that keeps the browser from contacting any
 * other server, and it only shows a notice once something was really blocked.
 * These tests run the script the way a page does (a classic script at load
 * time) and check the legal properties that matter:
 *
 *   - no consent  → the policy is in place, so nothing third-party is requested
 *   - consent     → no policy, and the decision expires after 180 days
 *   - bad storage → anything that is not a plausible timestamp means "no consent"
 *   - the notice  → appears only for real third-party blocks, never stores a
 *                   decision by itself, and "Keep blocked" persists nothing
 */

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const GATE_SOURCE = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), "../docs/assets/third-party.js"),
  "utf8",
);

const CONSENT_KEY = "aktion.consent.third-party";
const BLOCKED_MESSAGE = "aktion:third-party-blocked";
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const CONSENT_MAX_AGE_DAYS = 180;

interface Gate {
  isAllowed(): boolean;
  grant(): boolean;
  revoke(): void;
}

const gateApi = () => (window as unknown as { AktionThirdParty: Gate }).AktionThirdParty;
const policyMeta = () =>
  document.head.querySelector<HTMLMetaElement>('meta[http-equiv="Content-Security-Policy"]');
const policy = () => policyMeta()?.getAttribute("content") ?? "";
const noticeHost = () =>
  [...document.body.children].find((node) => node.shadowRoot) as HTMLElement | undefined;
const noticeText = () => noticeHost()?.shadowRoot?.textContent ?? "";

/** Run the gate as a classic <script> would, optionally with `data-connect`. */
function loadGate(connect?: string): void {
  const script = document.createElement("script");
  if (connect !== undefined) script.dataset.connect = connect;
  Object.defineProperty(document, "currentScript", { configurable: true, get: () => script });
  try {
    (0, eval)(GATE_SOURCE);
  } finally {
    delete (document as { currentScript?: unknown }).currentScript;
  }
}

/** Fire what the browser fires when the policy blocks a request. */
function reportViolation(blockedURI: string, disposition = "enforce"): void {
  const event = new Event("securitypolicyviolation");
  Object.assign(event, { blockedURI, disposition });
  document.dispatchEvent(event);
}

const saveConsent = (grantedAt: number) => localStorage.setItem(CONSENT_KEY, String(grantedAt));

describe("docs third-party gate", () => {
  const listeners: Array<[EventTarget, string, EventListenerOrEventListenerObject]> = [];
  let reload: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    // The gate registers listeners on `document` / `window` at load time; keep
    // track of them so one test's gate cannot react to the next test's events.
    for (const target of [document, window] as EventTarget[]) {
      const original = target.addEventListener.bind(target);
      vi.spyOn(target, "addEventListener").mockImplementation((type, listener, options) => {
        if (listener) listeners.push([target, type, listener]);
        original(type, listener, options);
      });
    }
    reload = vi.fn();
    vi.spyOn(window.location, "reload").mockImplementation(reload);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const [target, type, listener] of listeners.splice(0)) {
      target.removeEventListener(type, listener);
    }
    policyMeta()?.remove();
    noticeHost()?.remove();
    localStorage.clear();
    delete (window as { AktionThirdParty?: Gate }).AktionThirdParty;
  });

  describe("without consent", () => {
    it("blocks every request to other servers with a Content-Security-Policy", () => {
      loadGate();

      for (const directive of ["img-src", "media-src", "connect-src", "frame-src", "style-src"]) {
        expect(policy()).toContain(`${directive} 'self' data: blob:`);
      }
      expect(policy()).toContain("font-src 'self' data:");
      expect(gateApi().isAllowed()).toBe(false);
    });

    it("leaves scripts alone so the page's own inline scripts keep working", () => {
      loadGate();

      expect(policy()).not.toMatch(/(?:^|; )(?:default|script)-src/);
    });

    it("lets a page add specific https origins to connect-src with data-connect", () => {
      loadGate("https://openrouter.ai https://api.example.com:8443");

      const connect = policy().split("; ").find((part) => part.startsWith("connect-src"));
      expect(connect).toBe(
        "connect-src 'self' data: blob: https://openrouter.ai https://api.example.com:8443",
      );
    });

    it("ignores data-connect values that are not plain https origins", () => {
      loadGate(
        "http://insecure.example https://example.com/path javascript:alert(1) *.example.com " +
          "https://evil.example;script-src",
      );

      expect(policy()).toContain("connect-src 'self' data: blob:;");
      expect(policy()).not.toMatch(/insecure|example|evil|javascript/);
    });
  });

  describe("with consent", () => {
    it("adds no policy and reports the content as allowed", () => {
      saveConsent(Date.now());

      loadGate();

      expect(policyMeta()).toBeNull();
      expect(gateApi().isAllowed()).toBe(true);
    });

    it("stops honouring a consent after 180 days", () => {
      saveConsent(Date.now() - (CONSENT_MAX_AGE_DAYS - 1) * MS_PER_DAY);
      loadGate();
      expect(gateApi().isAllowed()).toBe(true);

      delete (window as { AktionThirdParty?: Gate }).AktionThirdParty;
      saveConsent(Date.now() - (CONSENT_MAX_AGE_DAYS + 1) * MS_PER_DAY);
      loadGate();
      expect(gateApi().isAllowed()).toBe(false);
      expect(policyMeta()).not.toBeNull();
    });

    it.each([
      ["not a number", "yes"],
      ["empty", ""],
      ["zero", "0"],
      ["negative", "-5"],
      ["in the future", String(Date.now() + MS_PER_DAY)],
    ])("treats a stored value that is %s as no consent", (_label, stored) => {
      localStorage.setItem(CONSENT_KEY, stored);

      loadGate();

      expect(gateApi().isAllowed()).toBe(false);
      expect(policyMeta()).not.toBeNull();
    });

    it("treats unreadable storage as no consent, even if a decision was saved", () => {
      saveConsent(Date.now());
      vi.spyOn(localStorage, "getItem").mockImplementation(() => {
        throw new DOMException("blocked", "SecurityError");
      });

      loadGate();

      expect(gateApi().isAllowed()).toBe(false);
      expect(policyMeta()).not.toBeNull();
    });
  });

  describe("grant() and revoke()", () => {
    it("grant() saves the time of the decision and reloads the page", () => {
      loadGate();
      const before = Date.now();

      expect(gateApi().grant()).toBe(true);

      expect(Number(localStorage.getItem(CONSENT_KEY))).toBeGreaterThanOrEqual(before);
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it("grant() reports failure, and does not reload, when storage is blocked", () => {
      loadGate();
      vi.spyOn(localStorage, "setItem").mockImplementation(() => {
        throw new DOMException("quota", "QuotaExceededError");
      });

      expect(gateApi().grant()).toBe(false);
      expect(reload).not.toHaveBeenCalled();
    });

    it("revoke() deletes the saved decision and reloads the page", () => {
      saveConsent(Date.now());
      loadGate();

      gateApi().revoke();

      expect(localStorage.getItem(CONSENT_KEY)).toBeNull();
      expect(reload).toHaveBeenCalledTimes(1);
    });
  });

  describe("the notice", () => {
    it("shows once something third-party was blocked, listing each host once", () => {
      loadGate();
      expect(noticeHost()).toBeUndefined();

      reportViolation("https://images.unsplash.com/photo-1.jpg");
      reportViolation("https://api.coingecko.com/v3/prices");
      reportViolation("https://images.unsplash.com/photo-2.jpg");

      expect(noticeHost()).toBeDefined();
      const text = noticeText();
      expect(text).toContain("api.coingecko.com, images.unsplash.com");
      expect(text.match(/images\.unsplash\.com/g)).toHaveLength(1);
      expect(text).toContain("Allow third-party content");
      expect(text).toContain("Keep blocked");
    });

    it.each([
      ["an inline block", "inline", "enforce"],
      ["an eval block", "eval", "enforce"],
      ["an empty URI", "", "enforce"],
      ["a request to this site", `${location.origin}/assets/site.js`, "enforce"],
      ["a report-only violation", "https://images.unsplash.com/photo.jpg", "report"],
    ])("stays hidden for %s", (_label, blockedURI, disposition) => {
      loadGate();

      reportViolation(blockedURI, disposition);

      expect(noticeHost()).toBeUndefined();
    });

    it("never saves a decision by itself, and Keep blocked stores nothing", () => {
      loadGate();
      reportViolation("https://images.unsplash.com/photo.jpg");
      expect(localStorage.getItem(CONSENT_KEY)).toBeNull();

      const keep = [...(noticeHost()?.shadowRoot?.querySelectorAll("button") ?? [])].find(
        (button) => button.textContent === "Keep blocked",
      );
      keep?.click();

      expect(noticeHost()).toBeUndefined();
      expect(localStorage.getItem(CONSENT_KEY)).toBeNull();
      expect(reload).not.toHaveBeenCalled();

      reportViolation("https://api.coingecko.com/v3/prices");
      expect(noticeHost()).toBeUndefined();
    });

    it("Allow saves the decision and reloads", () => {
      loadGate();
      reportViolation("https://images.unsplash.com/photo.jpg");

      const allow = [...(noticeHost()?.shadowRoot?.querySelectorAll("button") ?? [])].find(
        (button) => button.textContent === "Allow third-party content",
      );
      allow?.click();

      expect(localStorage.getItem(CONSENT_KEY)).not.toBeNull();
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it("links to the privacy policy section that explains the choice", () => {
      loadGate();
      reportViolation("https://images.unsplash.com/photo.jpg");

      const link = noticeHost()?.shadowRoot?.querySelector("a");
      expect(link?.getAttribute("href")).toMatch(/privacy\.html#third-party-content$/);
    });
  });

  describe("demo iframes", () => {
    it("a framed page reports blocked hosts to its parent instead of showing a notice", () => {
      const postMessage = vi.fn();
      vi.spyOn(window, "parent", "get").mockReturnValue({ postMessage } as unknown as Window);
      loadGate();

      reportViolation("https://images.unsplash.com/photo.jpg");

      expect(noticeHost()).toBeUndefined();
      expect(postMessage).toHaveBeenCalledWith(
        { type: BLOCKED_MESSAGE, hosts: ["images.unsplash.com"] },
        location.origin,
      );
    });

    it("the top-level page shows the notice for hosts reported by a frame", () => {
      loadGate();

      window.dispatchEvent(
        new MessageEvent("message", {
          origin: location.origin,
          data: { type: BLOCKED_MESSAGE, hosts: ["tile.openstreetmap.org"] },
        }),
      );

      expect(noticeText()).toContain("tile.openstreetmap.org");
    });

    it.each([
      ["another origin", "https://evil.example", { type: BLOCKED_MESSAGE, hosts: ["x.example"] }],
      ["another message type", location.origin, { type: "something-else", hosts: ["x.example"] }],
      ["no data", location.origin, null],
    ])("ignores a message from %s", (_label, origin, data) => {
      loadGate();

      window.dispatchEvent(new MessageEvent("message", { origin, data }));

      expect(noticeHost()).toBeUndefined();
    });

    it("shows only string hosts from a frame's message, as plain text", () => {
      loadGate();

      window.dispatchEvent(
        new MessageEvent("message", {
          origin: location.origin,
          data: { type: BLOCKED_MESSAGE, hosts: ["<img src=x onerror=alert(1)>", 42, null, ""] },
        }),
      );

      const shadow = noticeHost()?.shadowRoot;
      expect(shadow?.querySelector("img")).toBeNull();
      expect(shadow?.textContent).toContain("<img src=x onerror=alert(1)>");
    });
  });
});
