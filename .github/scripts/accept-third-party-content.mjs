// Pre-script for Primajin/screenshots-ci-action (see ../workflows/_screenshots.yml).
//
// The docs block third-party content (sample photos, public APIs, a map, ...)
// until a visitor accepts it. The showcase screenshots are meant to show that
// content, so this records the consent first; the action reuses the resulting
// localStorage for every capture.
//
// Keep CONSENT_KEY in sync with docs/assets/third-party.js.
const CONSENT_KEY = "aktion.consent.third-party";

export default async ({ page, url }) => {
  // Any document on the site will do: localStorage belongs to the origin.
  await page.goto(new URL("privacy.html", url).href, { waitUntil: "domcontentloaded" });
  await page.evaluate((key) => localStorage.setItem(key, String(Date.now())), CONSENT_KEY);
};
