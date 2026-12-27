# Kataloff

Static React/Vite site prepared for GitHub Pages.

## Public pages

The site targets the root of `https://kataloff-if.ru/`. The build renders HTML for
`/` and `/calculator/` from the same React components that run in the browser.
Both URLs are in the generated sitemap. The account under `/check/` and the error
page are marked `noindex`. Older `/#/calculator` and `/#/check?data=…` links still
work. The personal payload stays in the fragment during navigation.

## Build and verification

Run the following from the repository root with Node 22.12+ or 24.

```sh
cd frontend
npm ci
npm run lint
npm test
npm run preview
```

`npm test` rebuilds `frontend/dist` and checks the generated pages, calculator
limits and personal link handling. Preview uses that directory. Customer lookup
needs the existing FinPay configuration.

## Publishing via GitHub Pages

For changes limited to the public site, use `npm run build:public` from `frontend`.
This renders and tests both public pages in a separate `public-static/` bundle
while preserving `docs/check/` and its `static/` or legacy `assets/` files. The account still receives legacy links in
the URL fragment. This mode requires those existing files and skips rebuilding
the private lookup. It does not need new FinPay credentials.

For a full release including account changes, use `npm run build:pages` from `frontend` in the configured release environment.
The command checks the lookup settings, builds and tests the full site, then
updates `docs/`. Check the generated diff, domain and deployment branch before
publishing. A source change alone does not refresh the checked-in Pages build.

## Runtime Notes

- The calculator runs fully in the browser and does not require the Go backend.
- `VITE_WHATSAPP_NUMBER` is optional; if omitted, the frontend uses `79380000599`.
- The installment lookup page calls the FinPay API directly from the browser. The keys (`VITE_FINPAY_LOOKUP_KEYS`, comma-separated, one per FinPay company; every company is searched and results are merged) are sent as `X-API-Key` and are public in the generated JavaScript, so it must be a FinPay personal API key whose role holds only `installments:public_lookup`.

Local environment files such as `.env` are ignored by git. Use the checked-in `.env.example` files as templates.
