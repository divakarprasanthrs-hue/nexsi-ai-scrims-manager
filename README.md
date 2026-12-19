# NEXSI ESPORTS · Scrims Manager

A branded tournament workspace for Free Fire scrims. The dashboard supports independent tournaments, team rosters, lobby review, confirmed match results, cumulative scoring and standings graphics.

## Run locally

Use Node.js 22 or newer.

~~~sh
pnpm install
pnpm dev
~~~

Open http://localhost:3000. The landing page is at /welcome.html. The workspace starts empty. Select **Explore sample** on the empty leaderboard to open a separate example with 12 teams and three matches.

## Workspace behavior

- Create or switch tournaments in **Tournaments**.
- Import team names one per line in **Teams**. CSV files use the team name as the first column and player names in the remaining columns.
- Edit team rosters and logos from the team list.
- Enter lobby mappings manually or review OCR suggestions.
- Confirm results in **Match processing**. Placement, kills, bonuses and penalties are editable. Optional player statistics use one `name: kills` entry per line.
- Correct or delete a match from **Match history**. Standings are recalculated from confirmed results.
- Adjust scoring and tie-break order in **Scoring rules**.
- Export PNG, JPG or PDF graphics from **Point table studio** or **Export center**.
- Configure the Discord invite and Instagram link in **Settings**. The Discord invite is blank until provided.
- Download and restore workspace backups in **Settings**.

Workspace records currently live in the browser's local storage. They do not sync across devices or accounts. Backups can be restored in the same application.

## OCR

Screenshot recognition runs in the browser using bundled Tesseract.js 7, its WebAssembly engine and the English recognition model. No OCR server, API key or environment variable is required. Images remain in the browser during recognition.

Choose screenshots in **Lobby analysis** or **Match processing**, then select **Analyze screenshots**. The first run downloads the bundled engine and model. Review and correct the extracted text before confirming results. Recognition accuracy depends on screenshot quality and layout.

The vendored OCR assets and their licenses are in `public/ocr`. They are served with the application on Vercel.

## Build and tests

~~~sh
pnpm test
pnpm build
pnpm start
~~~

Tests cover normalization, duplicate detection, fuzzy matching, scoring, cumulative standings and invalid match rows.

## Deployment status

The Next.js application can be built on Vercel using the Next.js framework preset and the `pnpm build` build command. OCR assets are included in the repository and require no additional hosting.

Vercel can build production deployments from the production branch and previews from pull requests.

## Persistence and account support

The Supabase SQL file is a **data-model draft**. The current workspace does not connect to Supabase, provide administrator login, or synchronize records. Those capabilities remain to be implemented before this can be used as a shared production administration system. The draft has not been applied to a database.

## Project layout

- `app/` — Next.js entry point
- `public/` — dashboard, styles, scoring logic, sample workspace and brand assets
- `public/ocr/` — bundled Tesseract.js engine and English model
- `supabase/` — draft relational model
- `tests/` — scoring and validation tests
