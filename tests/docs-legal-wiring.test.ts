/**
 * The docs site's legal wiring must survive the next person who adds a page.
 *
 * The site is served in Germany and the rest of the EU, so three things have
 * to stay true as it grows (GDPR Art. 6/13, TDDDG § 25, DDG § 5):
 *
 *   1. Every page loads the third-party gate FIRST, so nothing is requested
 *      from another server before the visitor agrees.
 *   2. Every page reaches the legal notice and the privacy policy (§ 5 DDG
 *      wants the Impressum "easily recognisable, directly reachable").
 *   3. Fonts, icons and libraries are served by the site itself — a CDN link
 *      in a page would quietly re-introduce the IP transfer the gate prevents.
 *
 * These are static checks over the shipped HTML/JS/CSS, so they run in
 * milliseconds and fail with the name of the offending file.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const docsRoot = join(repoRoot, "docs");

const LEGAL_PAGES = ["legal-notice.html", "privacy.html", "cookies.html", "terms.html", "licenses.html"];

/** Pages that ask before loading third-party previews themselves (click-to-load). */
const CLICK_TO_LOAD_PAGES = new Set(["index.html", "ui-providers.html"]);
/** A page that only redirects to another one: nothing to gate, nothing to link. */
const REDIRECT_STUBS = new Set(["theme-customization.html"]);

/** Hosts the docs must never load fonts, icons or libraries from. */
const FORBIDDEN_LOAD_HOSTS = ["cdnjs.cloudflare.com", "fonts.googleapis.com", "fonts.gstatic.com", "esm.sh"];
/** Allowed only on the click-to-load pages, where the visitor opts in per preview. */
const CLICK_TO_LOAD_HOSTS = ["unpkg.com", "cdn.jsdelivr.net"];

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const vendorRoot = join(docsRoot, "assets", "vendor");
const docsFiles = walk(docsRoot).filter((file) => !file.startsWith(vendorRoot));
const rel = (file: string) => relative(docsRoot, file);
const read = (file: string) => readFileSync(file, "utf8");

const pages = docsFiles.filter((file) => file.endsWith(".html") && !rel(file).startsWith("assets"));

/** `<link href="…">` or `<script src="…">`: the tags that make a browser fetch a file on page load. */
const LOADING_TAG_URL = /<(?:link|script)\b[^>]*\b(?:href|src)\s*=\s*["']([^"']+)["']/gi;

/** The URL of every file a page loads. */
const loadedUrls = (html: string): string[] => Array.from(html.matchAll(LOADING_TAG_URL), ([, url = ""]) => url);

/**
 * The host an absolute (`https://host/…`) or protocol-relative (`//host/…`) URL points at, or ""
 * for a path on this site. Parsed with `URL`, so tricks like `https://allowed.example@evil.example/`
 * resolve to the host the browser really contacts.
 */
function remoteHost(url: string): string {
  if (!/^(?:https?:)?\/\//i.test(url)) return "";
  try {
    return new URL(url, "https://docs.invalid").hostname;
  } catch {
    return "";
  }
}

/** True for `host` itself and any subdomain of it, never for look-alikes such as `xhost` or `host.evil.example`. */
const isHostOrSubdomain = (host: string, parent: string) => host === parent || host.endsWith(`.${parent}`);

describe("docs CDN guard helpers", () => {
  it("collects link hrefs and script srcs, whatever the attribute order or quote style", () => {
    const html = `
      <link rel="stylesheet" href="assets/site.css?v=1" />
      <script type="module" src='https://cdn.example/app.js'></script>
      <a href="https://not-loaded.example/">a link, not a load</a>
      <img src="https://not-loaded.example/pic.png">`;

    expect(loadedUrls(html)).toEqual(["assets/site.css?v=1", "https://cdn.example/app.js"]);
  });

  it.each([
    ["an absolute https URL", "https://cdnjs.cloudflare.com/ajax/libs/x.css", "cdnjs.cloudflare.com"],
    ["an absolute http URL", "http://fonts.gstatic.com/s/x.woff2", "fonts.gstatic.com"],
    ["a protocol-relative URL", "//fonts.googleapis.com/css2?family=Inter", "fonts.googleapis.com"],
    ["an upper-case URL", "HTTPS://Fonts.GoogleAPIs.com/css", "fonts.googleapis.com"],
    ["a URL with a port", "https://esm.sh:443/codemirror", "esm.sh"],
    ["a URL whose userinfo imitates another host", "https://fonts.googleapis.com@evil.example/x.css", "evil.example"],
  ])("finds the host of %s", (_label, url, host) => {
    expect(remoteHost(url)).toBe(host);
  });

  it.each([
    ["a relative path", "assets/vendor/fonts/fonts.css"],
    ["a root-relative path", "/aktion/assets/site.css"],
    ["a data URL", "data:text/css;base64,AAAA"],
    ["a mailto link", "mailto:someone@example.org"],
    ["an empty value", ""],
    ["an unparseable URL", "https://"],
  ])("treats %s as a path on this site", (_label, url) => {
    expect(remoteHost(url)).toBe("");
  });

  it("matches a host and its subdomains but not look-alikes", () => {
    expect(isHostOrSubdomain("fonts.googleapis.com", "fonts.googleapis.com")).toBe(true);
    expect(isHostOrSubdomain("a.b.fonts.googleapis.com", "fonts.googleapis.com")).toBe(true);
    expect(isHostOrSubdomain("xfonts.googleapis.com", "fonts.googleapis.com")).toBe(false);
    expect(isHostOrSubdomain("fonts.googleapis.com.evil.example", "fonts.googleapis.com")).toBe(false);
    expect(isHostOrSubdomain("", "fonts.googleapis.com")).toBe(false);
  });
});

describe("docs legal wiring", () => {
  it("ships all five legal pages", () => {
    for (const page of LEGAL_PAGES) expect(existsSync(join(docsRoot, page)), page).toBe(true);
  });

  it("finds the docs pages it is meant to check", () => {
    expect(pages.length).toBeGreaterThan(40);
  });

  describe.each(pages.map((file) => [rel(file), file]))("%s", (name, file) => {
    const html = read(file);

    it.skipIf(CLICK_TO_LOAD_PAGES.has(name) || REDIRECT_STUBS.has(name))(
      "loads the third-party gate as its first script",
      () => {
        const gate = html.search(/<script\b[^>]*\bsrc="[^"]*assets\/third-party\.js(?:\?[^"]*)?"/);
        expect(gate, "third-party.js script tag").toBeGreaterThanOrEqual(0);
        expect(html.search(/<script\b/), "the gate must come before any other script").toBe(gate);
      },
    );

    it.skipIf(REDIRECT_STUBS.has(name))("links to the legal notice and the privacy policy", () => {
      const linkedDirectly = html.includes("legal-notice.html") && html.includes("privacy.html");
      // site.js appends the legal footer to <main> on every page that loads it.
      const footerFromSiteJs = /assets\/site\.js/.test(html) && /<main\b/.test(html);
      expect(linkedDirectly || footerFromSiteJs).toBe(true);
    });
  });

  it("the shared footer links to every legal page", () => {
    const siteJs = read(join(docsRoot, "assets", "site.js"));
    for (const page of LEGAL_PAGES) expect(siteJs, page).toContain(page);
  });

  it("does not load fonts, icons or libraries from a CDN", () => {
    const offenders: string[] = [];
    for (const file of docsFiles) {
      const name = rel(file);
      const text = read(file);
      if (name.endsWith(".html")) {
        const forbidden = [...FORBIDDEN_LOAD_HOSTS, ...(CLICK_TO_LOAD_PAGES.has(name) ? [] : CLICK_TO_LOAD_HOSTS)];
        for (const url of loadedUrls(text)) {
          const host = remoteHost(url);
          const blocked = forbidden.find((candidate) => isHostOrSubdomain(host, candidate));
          if (blocked) offenders.push(`${name} loads ${blocked}`);
        }
      }
      if (name.endsWith(".html") || name.endsWith(".css")) {
        if (/@import\s+(?:url\()?\s*["']?https?:\/\//i.test(text)) offenders.push(`${name} @imports a remote stylesheet`);
      }
      if (name.endsWith(".js")) {
        if (/(?:\bfrom|\bimport\s*\(?)\s*["']https?:\/\//.test(text)) offenders.push(`${name} imports a remote module`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("every link into a legal page (or the deployment privacy section) hits a real anchor", () => {
    const linkTargets = /\b(privacy|cookies|licenses|terms|legal-notice)\.html#([\w-]+)|\b(deployment)\.html#(privacy[\w-]*)/g;
    const sources = [...docsFiles.filter((file) => /\.(html|js)$/.test(file)), join(repoRoot, "README.md")];
    const missing: string[] = [];
    for (const source of sources) {
      for (const match of read(source).matchAll(linkTargets)) {
        const page = `${match[1] ?? match[3]}.html`;
        const anchor = match[2] ?? match[4];
        if (!read(join(docsRoot, page)).includes(`id="${anchor}"`)) missing.push(`${page}#${anchor}`);
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });
});
