# Offline-Wertpapier-Logos (`public/logos/`)

Dieser Ordner dient der **100 % lokalen, DSGVO-konformen** Auslieferung optionaler Wertpapier-Icons im Portfolio-Tracker — komplett ohne externe Logo-CDNs (wie das abgeschaltete `logo.clearbit.com`) und ohne Drittanbieter-Requests.

## Dateinamen-Konvention

Hinterlege Logos optional als SVG (bevorzugt) oder PNG in Kleinbuchstaben:

- `{tickerLower}.svg` oder `{tickerLower}.png` — z. B. `iwda.svg`, `vwce.svg`, `nvda.svg`, `aapl.svg`, `alv.svg`, `sap.svg`, `btc.svg`
- `{isinLower}.svg` — z. B. `ie00bk5bqt80.svg`, `ie0031442068.svg`, `de0008404005.svg`

Trage abgelegte Dateinamen in `public/logos/manifest.json` unter `"files"` ein (z. B. `["iwda.svg", "nvda.svg"]`), damit der Browser nur tatsächlich vorhandene lokale Dateien lädt und keine unnötigen 404-Requests in der DevTools-Konsole auslöst.

## Automatischer Quiet-Luxury-Fallback

Ist für ein Wertpapier keine lokale Datei in `public/logos/` hinterlegt, rendert die Oberfläche über `src/dashboard/portfolio/providers/logoProvider.ts` automatisch ein ruhiges Monogramm-Badge in der Marken-Palette (`#e0937a`, `#c47a63`, `#d4b37e`, `#a89b8d`, `#7ab093`, `#efe7dd`).
