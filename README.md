# NEXSI ESPORTS — Scrims Manager

## Tournament workflow

1. Open **Tournament setup** or select **New tournament**.
2. Enter the tournament name, date, number of matches and points per kill.
3. Paste shortlisted teams one per line in slot order. Numbered lists are accepted. The roster preview shows the order.
4. Select **Start tournament** to lock the roster and match count. **Save draft** keeps the setup editable.
5. On **Match entry**, paste one result line per team in the same order. The format is \`total points, kills\`. Add \`, 1\` to the winner's line to record a win.
6. Review the preview and confirm the match. The next match opens automatically. After the last match, the final standings open.
7. Use **Match history** to correct a saved match. Corrections replace the old result and recalculate the standings.
8. Use **Point table studio** to edit saved match points, kills and wins manually, then export standings graphics.
9. Use **Reset scores** on the dashboard to clear match results while keeping the roster and planned match count. **Restore reset scores** restores the last reset.

Example for three teams

~~~text
17, 5, 1
12, 3
8, 2
~~~

Named lines also work, for example \`NEXSI ESPORTS | 17 | 5 | 1\`. Names must follow the shortlist order. The entered total is authoritative. For pasted scores, the P.P column represents the remaining points after kill points, including any adjustments.

Workspace data is stored in the current browser. Use **Settings → Download backup** to save a copy. Data does not sync across devices or accounts.

## Development

~~~sh
pnpm install
pnpm dev
pnpm test
pnpm build
~~~

The dashboard is at http://localhost:3000. The application uses Next.js for hosting and browser modules for the tournament workspace.

The OCR engine remains bundled in \`public/ocr\` for future use. The simplified workflow uses pasted scores and does not require OCR.

## Deployment

The GitHub repository is connected to Vercel. Changes pushed to \`main\` trigger production builds.

The \`supabase\` SQL file is a data-model draft. Shared database persistence and administrator accounts are not connected.
