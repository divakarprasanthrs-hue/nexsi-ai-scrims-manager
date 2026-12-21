# Release review

The starting point was the supplied archive at commit 4f212ea04d1b8e6d6571090d2ceecdddda153344. The review covered the application modules, score rules, dashboard paths, OCR integration, poster rendering, persistence and dependency metadata. The third-party minified OCR runtime, model and WebAssembly were kept from the supplied distribution. The review did not exercise live accounts or change hosting settings.

## Changes by phase

| Phase | Work | How to check |
| --- | --- | --- |
| 1. Reliability | Fixed decimal parsing, numeric template labels, rounding during aggregation and false confirmations after local storage failures. Added validation before replacing backup data and HTTPS checks for social links. | Run pnpm test and try a fractional total. |
| 2. Workspace | Redesigned the dashboard, responsive navigation, progress and rankings. Added isolated lobbies with optional roster copying. | Switch between two lobbies and correct a match in only one. |
| 3. Results | Connected local OCR to the same reviewed scoring flow used by typed results. Added confidence notices, name suggestions and duplicate checks. | Scan a known table and compare every number before confirming. |
| 4. Studio | Added three themes, portrait, story, landscape and custom sizes. Oversized tables get numbered pages. Zeroes are muted. | Export PNG, JPG and PDF and verify names and totals. |
| 5. Cloud | Added optional Google OAuth with PKCE, owner-only database access, protected revisions, queued writes, retries and explicit guest imports. | Verify with two accounts and two devices after connecting real providers. |
| 6. Release | Removed unused dependencies and the obsolete parallel match entry flow. Updated the PostCSS dependency override. Added response headers and deployment instructions. | Run the production build and inspect a preview before promotion. |

## Verification

- The 15 original Node tests and 12 additional tests cover the workflow, score calculations, legacy workspaces, import validation, screenshot parsing and cloud write queue.
- Chromium checked the dashboard at desktop and mobile widths, two-lobby scoring, a synthetic high-contrast screenshot, corrections, backup, reset and restore. PNG, JPG and single-page PDF exports were generated. The sample poster uses the supplied demo tournament.
- A local PostgreSQL-compatible PGlite test ran the migration with two simulated users. It checked visibility, rejected anonymous access, denied direct revision changes and deletes, and verified stale updates could not replace a newer revision.
- A browser run with simulated OAuth and Supabase HTTP endpoints exercised the Google redirect, code exchange, guest separation, import, initial insert, update, reload and sign-out. This does not verify any real Google consent screen, callback registration, production policy configuration or hosted database.
- The dependency audit initially reported four PostCSS advisories. After the override, pnpm audit --prod reported no known vulnerabilities. An audit covers the dependency database at the time of the check. It does not certify the whole application.

## Reproduce additional checks

The optional tests in qa are separate from production dependencies. Run them in a disposable development copy.

- For the database check run `pnpm add -D @electric-sql/pglite@0.6.3`, then `node qa/database.mjs`. This creates an in-memory test database only.
- For the browser check install Python Playwright and Chromium, build in guest mode and start the app with `pnpm start -H 127.0.0.1 -p 3163`. Run `python qa/browser.py` from another terminal. Set CHROMIUM_PATH to use an existing installation. It runs in a new browser context and writes test outputs to a temporary folder.

## Open validation

Real match screenshots are needed to measure error rates across different HUD layouts, compression levels and stylized fonts. The local English model cannot infer arbitrary screen layouts. Validate the actual Vercel environment and Supabase project before relying on cloud saves. The workspace is one document per account, so operators should avoid simultaneous changes from multiple devices. This build does not merge conflicts, store screenshot originals, share data between accounts or provide live spectator updates.
