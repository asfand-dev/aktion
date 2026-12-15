# Vendored third-party files

The docs site serves everything it needs from its own origin, so opening a page
never sends a visitor's IP address to a CDN or a font host. These files are
copies of upstream releases. Do not edit them by hand.

| Path | What | Version | Licence |
| --- | --- | --- | --- |
| `fontawesome/` | Font Awesome Free icon CSS + WOFF2 fonts | 6.7.2 | Icons CC BY 4.0, fonts SIL OFL 1.1, code MIT. See `fontawesome/LICENSE.txt`. |
| `fonts/` | Inter, JetBrains Mono, Geist, Geist Mono, Roboto, Roboto Mono, IBM Plex Sans, IBM Plex Mono, Open Sans, Overpass (Latin subset, WOFF2) | see `fonts/fonts.css` | SIL OFL 1.1. See `fonts/LICENSES.txt`. |
| `codemirror.js` | CodeMirror 6 editor bundle for the playground | see `codemirror.LICENSES.txt` | MIT. See `codemirror.LICENSES.txt`. |
| `lottie/lottie.min.js` | lottie-web animation player | 5.12.2 | MIT. See `lottie/LICENSE.md`. |

`fonts/fonts.css` declares every family the built-in themes ask for through
`$theme({ fonts: { import } })`, and every docs page links it. Because the page
declares them, the runtime skips Google Fonts for those families.
`fonts/jetbrains-mono.css` is linked only by the home page and the tutorial,
which use JetBrains Mono for code.

## Refreshing a file

- **Font Awesome** — `npm pack @fortawesome/fontawesome-free@<version>`; copy
  `css/all.min.css`, `webfonts/*.woff2` and `LICENSE.txt`. Pages load it with
  `<link rel="stylesheet" href="…/vendor/fontawesome/css/all.min.css" data-rui-font-awesome>`.
- **Fonts** — request the Google Fonts CSS2 URL for the families in
  `fonts/fonts.css` with a current browser User-Agent, download the `latin`
  `woff2` files it lists, and update `fonts.css` and `LICENSES.txt`.
- **CodeMirror** — in a scratch directory install the packages listed in
  `codemirror.LICENSES.txt` at the versions you want, then bundle an entry file
  that re-exports each one as a namespace (`export * as state from "@codemirror/state"`,
  and likewise `view`, `commands`, `lang` ← `@codemirror/language`, `autocomplete`,
  `search`, `lint`, `highlight` ← `@lezer/highlight`) with
  `esbuild entry.js --bundle --minify --format=esm --target=es2020`. Regenerate
  `codemirror.LICENSES.txt` from the installed packages.
- **lottie-web** — `npm pack lottie-web@<version>`; copy `build/player/lottie.min.js`
  and `LICENSE.md`.
