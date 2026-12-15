/*
 * Third-party content gate for the Aktion docs.
 *
 * Many demos and component examples show things that live on other servers:
 * sample photos, public API data (weather, crypto prices, ...), videos, a map,
 * avatar illustrations. Fetching them sends the visitor's IP address and
 * browser details to those servers, so the docs only do it after the visitor
 * says yes (GDPR Art. 6(1)(a); in Germany also § 25 TDDDG).
 *
 * How it works:
 *   - Without a saved consent this script adds a Content-Security-Policy
 *     <meta> tag that limits images, media, fetch/XHR, frames, fonts and
 *     stylesheets to this site. Nothing third-party is requested.
 *   - The page keeps working: an Avatar degrades to initials, a demo that calls
 *     an API shows its own error state.
 *   - Only when something was actually blocked does a small notice appear, with
 *     the blocked hosts and two equally prominent buttons. "Allow" saves the
 *     decision in localStorage for CONSENT_MAX_AGE_DAYS and reloads the page.
 *   - Demos run in iframes report what they blocked to the page around them, so
 *     the notice shows once, at the top level.
 *
 * Load it as the FIRST script in <head> (a classic script, not a module): a
 * policy only covers requests made after it is added. Optional attribute
 * `data-connect="https://host https://other"` extends `connect-src` for a page
 * that must talk to a specific service (the chat bot talks to OpenRouter).
 *
 * Scripts are deliberately not restricted: no docs page loads a third-party
 * script, and a stricter policy risks breaking the pages' own inline scripts.
 *
 * Public API (window.AktionThirdParty): isAllowed(), grant(), revoke().
 */
(() => {
  "use strict";

  const CONSENT_KEY = "aktion.consent.third-party";
  const CONSENT_MAX_AGE_DAYS = 180;
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const BLOCKED_MESSAGE = "aktion:third-party-blocked";
  const HTTPS_ORIGIN = /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i;

  const script = document.currentScript;

  /** Origins from `data-connect` that look like plain https origins. */
  const extraConnectOrigins = () =>
    (script?.dataset.connect ?? "").split(/\s+/).filter((origin) => HTTPS_ORIGIN.test(origin));

  const buildPolicy = () => {
    const local = "'self' data: blob:";
    return [
      `img-src ${local}`,
      `media-src ${local}`,
      `connect-src ${[local, ...extraConnectOrigins()].join(" ")}`,
      `frame-src ${local}`,
      "font-src 'self' data:",
      `style-src ${local} 'unsafe-inline'`,
    ].join("; ");
  };

  const readConsentTime = () => {
    try {
      return Number(localStorage.getItem(CONSENT_KEY)) || 0;
    } catch {
      return 0; // storage blocked: treated as "no consent"
    }
  };

  const isAllowed = () => {
    const grantedAt = readConsentTime();
    const age = Date.now() - grantedAt;
    return grantedAt > 0 && age >= 0 && age < CONSENT_MAX_AGE_DAYS * MS_PER_DAY;
  };

  /** Save the decision and reload so the page loads without the policy. */
  const grant = () => {
    try {
      localStorage.setItem(CONSENT_KEY, String(Date.now()));
    } catch {
      return false;
    }
    location.reload();
    return true;
  };

  const revoke = () => {
    try {
      localStorage.removeItem(CONSENT_KEY);
    } catch {
      /* nothing was saved */
    }
    location.reload();
  };

  window.AktionThirdParty = { isAllowed, grant, revoke };
  if (isAllowed()) return;

  const meta = document.createElement("meta");
  meta.httpEquiv = "Content-Security-Policy";
  meta.content = buildPolicy();
  document.head.append(meta);

  // ---- the notice (only shown once something was blocked) ----------------

  const blockedHosts = new Set();
  const isEmbedded = window.parent !== window;
  let notice = null;
  let dismissed = false;

  const privacyUrl = () => {
    try {
      return new URL("../privacy.html#third-party-content", script?.src || location.href).href;
    } catch {
      return "privacy.html#third-party-content";
    }
  };

  const NOTICE_CSS = `
    :host { all: initial; --bg: #ffffff; --fg: #1f2430; --muted: #566074; --line: #cfd5e0; --accent: #4f46e5; }
    :host([data-theme="dark"]) { --bg: #171a22; --fg: #e8eaf0; --muted: #a2abbd; --line: #343a4a; --accent: #8b93ff; }
    @media (prefers-color-scheme: dark) {
      :host(:not([data-theme="light"])) { --bg: #171a22; --fg: #e8eaf0; --muted: #a2abbd; --line: #343a4a; --accent: #8b93ff; }
    }
    .box { position: fixed; z-index: 2147483000; left: 50%; bottom: 16px; transform: translateX(-50%);
      box-sizing: border-box; width: min(720px, calc(100vw - 24px)); padding: 14px 16px; border-radius: 12px;
      border: 1px solid var(--line); background: var(--bg); color: var(--fg);
      box-shadow: 0 10px 34px rgba(0, 0, 0, 0.28); font: 14px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
    h2 { margin: 0 0 4px; font-size: 15px; }
    p { margin: 0 0 10px; color: var(--muted); }
    .hosts { color: var(--fg); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; word-break: break-word; }
    .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    button { font: inherit; padding: 7px 14px; border-radius: 8px; border: 1px solid var(--accent);
      background: transparent; color: var(--accent); cursor: pointer; }
    button:hover { background: var(--accent); color: var(--bg); }
    button:focus-visible, a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    a { color: var(--accent); margin-left: auto; }
    .error { color: #c0392b; margin-top: 8px; }
  `;

  const buildNotice = () => {
    const host = document.createElement("div");
    const theme = document.documentElement.getAttribute("data-doc-theme");
    if (theme === "light" || theme === "dark") host.dataset.theme = theme;
    const root = host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = NOTICE_CSS;

    const box = document.createElement("section");
    box.className = "box";
    box.setAttribute("role", "region");
    box.setAttribute("aria-label", "Third-party content");

    const title = document.createElement("h2");
    title.textContent = "Third-party content is blocked";

    const text = document.createElement("p");
    const hosts = document.createElement("span");
    hosts.className = "hosts";
    text.append(
      "This page tried to load images, media, maps or data from other servers: ",
      hosts,
      ". Loading them sends your IP address and browser details to those servers, some of them outside the EU/EEA " +
        "(for example in the United States). It stays blocked until you allow it, and the page works without it.",
    );

    const allow = document.createElement("button");
    allow.type = "button";
    allow.textContent = "Allow third-party content";
    const keep = document.createElement("button");
    keep.type = "button";
    keep.textContent = "Keep blocked";
    const more = document.createElement("a");
    more.href = privacyUrl();
    more.textContent = "Privacy details";

    const row = document.createElement("div");
    row.className = "row";
    row.append(allow, keep, more);

    box.append(title, text, row);
    root.append(style, box);

    allow.addEventListener("click", () => {
      if (grant()) return;
      const error = document.createElement("p");
      error.className = "error";
      error.textContent = "Your browser blocks local storage, so this choice cannot be saved.";
      box.append(error);
    });
    keep.addEventListener("click", () => {
      dismissed = true;
      host.remove();
      notice = null;
    });

    return { host, hosts };
  };

  const showNotice = () => {
    if (dismissed || isEmbedded) return;
    const render = () => {
      notice ??= buildNotice();
      notice.hosts.textContent = [...blockedHosts].sort().join(", ");
      if (!notice.host.isConnected) (document.body ?? document.documentElement).append(notice.host);
    };
    if (document.body) render();
    else document.addEventListener("DOMContentLoaded", render, { once: true });
  };

  // ---- collecting what was blocked ---------------------------------------

  const hostOf = (blockedUri) => {
    try {
      const url = new URL(blockedUri);
      return url.host && url.host !== location.host ? url.host : "";
    } catch {
      return ""; // "inline", "eval" or empty: not a third-party request
    }
  };

  document.addEventListener("securitypolicyviolation", (event) => {
    if (event.disposition !== "enforce") return;
    const host = hostOf(event.blockedURI);
    if (!host) return;
    blockedHosts.add(host);
    if (isEmbedded) window.parent.postMessage({ type: BLOCKED_MESSAGE, hosts: [host] }, location.origin);
    else showNotice();
  });

  // A demo iframe cannot show the notice itself; the page around it does.
  window.addEventListener("message", (event) => {
    if (event.origin !== location.origin || event.data?.type !== BLOCKED_MESSAGE) return;
    for (const host of event.data.hosts ?? []) if (typeof host === "string" && host) blockedHosts.add(host);
    if (isEmbedded) window.parent.postMessage(event.data, location.origin);
    else showNotice();
  });
})();
