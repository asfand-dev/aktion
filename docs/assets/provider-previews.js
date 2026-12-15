/**
 * Click-to-load for the UI-provider previews (home page and ui-providers.html).
 *
 * The previews run React, Material UI, Bootstrap and Tailwind straight from
 * public CDNs (unpkg.com, cdn.jsdelivr.net). Fetching them shares the visitor's
 * IP address with those services, so nothing is requested until the visitor
 * presses the button (GDPR Art. 6(1)(a)). The choice is not stored: the next
 * visit asks again.
 */

const PLACEHOLDER_DOC =
  '<!doctype html><meta charset="utf-8"><body style="margin:0;height:100vh;display:grid;place-items:center;' +
  'font:13px system-ui,sans-serif;color:#8a93a6">Preview not loaded</body>';

/**
 * @param {object} options
 * @param {Iterable<HTMLIFrameElement>} options.frames  the preview iframes
 * @param {Element} options.before  the notice is inserted in front of this element
 * @param {() => void} options.render  sets every frame's `srcdoc` to its real preview
 * @returns {{ isLoaded: () => boolean }}
 */
export function loadPreviewsOnClick({ frames, before, render }) {
  for (const frame of frames) frame.srcdoc = PLACEHOLDER_DOC;

  const text = document.createElement("p");
  text.style.cssText = "margin:0 0 10px;font-size:13px;opacity:.8;";
  text.textContent =
    "These live previews run React, Material UI, Bootstrap and Tailwind straight from the unpkg.com and " +
    "jsDelivr CDNs. Loading them shares your IP address with those services, so they only load when you ask.";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn-ghost";
  button.textContent = "Load live previews";

  const notice = document.createElement("div");
  notice.style.cssText = "max-width:760px;margin:0 auto 16px;text-align:center;";
  notice.append(text, button);
  before.parentNode.insertBefore(notice, before);

  let loaded = false;
  button.addEventListener("click", () => {
    loaded = true;
    notice.remove();
    render();
  });

  return { isLoaded: () => loaded };
}
