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
- Confirm results in **Match processing**. Placement, kills, bonuses and penalties are editable. Optional player statistics use one \`name: kills\` entry per line.
- Correct or delete a match from **Match history**. Standings are recalculated from confirmed results.
- Adjust scoring and tie-break order in **Scoring rules**.
- Export PNG, JPG or PDF graphics from **Point table studio** or **Export center**.
- Configure the Discord invite and Instagram link in **Settings**. The Discord invite is blank until provided.
- Download and restore workspace backups in **Settings**.

Workspace records currently live in the browser's local storage. They do not sync across devices or accounts. Backups can be restored in the same application.

## OCR worker

The Python worker uses EasyOCR. Install and run it in a separate environment.

~~~sh
python -m venv .venv
# Activate the environment using your shell's standard activation command.
pip install -r worker/requirements.txt
uvicorn worker.main:app --host 127.0.0.1 --port 8000
~~~

Copy .env.example to .env.local and set OCR_WORKER_URL to the worker's base URL. Restart Next.js after changing the value. The first OCR request downloads the English recognition model and can take longer than subsequent requests.

The Next.js endpoint accepts a multipart image under the field \`file\` and forwards it to the worker's \`/api/ocr\` endpoint. The worker returns text lines with confidence and bounding boxes. The review screen allows correction before any result is saved. The match parser recognizes \`player: kills\` lines and placement lines following a recognized team heading. It suggests a team only when the roster match is sufficiently distinct. Other text requires manual review.

The worker limits images to 12 MB. Hosting platforms may impose smaller request limits. OCR accuracy depends on image quality and layout.

## Build and tests

~~~sh
pnpm test
pnpm build
pnpm start
~~~

Tests cover normalization, duplicate detection, fuzzy matching, scoring, cumulative standings and invalid match rows.

## Deployment status

The Next.js application can be built on Vercel using the Next.js framework preset and the \`pnpm build\` build command. Set \`OCR_WORKER_URL\` to the separately hosted worker's base URL in the Vercel environment. The included render.yaml describes the Python service for Render. The worker requires enough memory and startup time for PyTorch and EasyOCR.

A GitHub repository and Vercel project have not been created or connected. GitHub integration can be configured in Vercel after the repository exists. Vercel can build production deployments from the production branch and previews from pull requests.

## Persistence and account support

The Supabase SQL file is a **data-model draft**. The current workspace does not connect to Supabase, provide administrator login, or synchronize records. Those capabilities remain to be implemented before this can be used as a shared production administration system. The draft has not been applied to a database.

## Project layout

- \`app/\` — Next.js entry point and OCR endpoint
- \`public/\` — dashboard, styles, scoring logic, sample workspace and brand assets
- \`worker/\` — Python OCR service
- \`supabase/\` — draft relational model
- \`tests/\` — scoring and validation tests
