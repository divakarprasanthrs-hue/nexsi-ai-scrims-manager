# NEXSI Scrims Manager

Next.js app for Free Fire scrims. The existing /dashboard.html address is preserved. This is a full replacement source tree. Do not copy it over the old public directory without removing the obsolete public/dashboard.html and public/studio.js files. The dashboard is now a Next.js route.

## 1. Try the upgrade

Use Node.js 24 and pnpm 11.25.0. From the folder containing package.json run

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm start
```

Open [the local dashboard](http://localhost:3000/dashboard.html). For development use `pnpm dev` instead of build and start. For an immediate example, choose Settings → Open sample tournament. The sample uses fictional scores. Guest mode works with no credentials.

## 2. Protect existing results

1. In the browser where you currently keep your scores, open [the live dashboard](https://nexsi-ai-scrims-manager.vercel.app/dashboard.html). Choose Settings → Download backup. Repeat for any other browser with separate tournaments.
2. Existing guest data on the same site and browser profile uses the original nexsi-v1 key. Each original tournament opens as Lobby 1. A preview deployment or localhost has separate browser storage.
3. On a new domain, restore the backup in a fresh guest workspace. Restore replaces all tournaments in the current workspace, including a cloud workspace if signed in.
4. After signing in on the original browser, choose Settings → Import guest data once. This copies guest tournaments into the signed-in account with new IDs and leaves the originals in the browser. Repeating it creates additional copies. To import on another domain, restore the file as a guest there first.
5. Wait for Synced and verify a second device before clearing browser data. Unconfirmed entries are temporary. Confirm the match before reloading or signing out.

## 3. Run a tournament

- Set up tournament → enter the title, lobby name, date, match count, kill value and placement rules. The title is shared across lobbies. Paste one team per line in slot order. Use Save draft to keep editing. Start tournament locks the roster and rules for that lobby.
- Lobbies → Add lobby creates a separate match history and standings. Optionally copy the current roster. Switch lobbies in the header. For concurrent sessions, save one device at a time. The cloud version checks apply to the whole workspace.
- In Match entry, paste total points, kills and an optional winner flag for each team in slot order. For example, for two teams use

```text
17, 5, 1
12, 3
```

- Entered totals include elimination points and adjustments. Elim shows kills times points per kill. Pos is total minus elimination points for pasted scores. The on-screen Eliminations metric counts raw kills. The default tie order is total, kill points, wins, best recorded placement and then team name. Pasted totals do not supply an explicit placement.
- Use Match history to correct a saved match or the manual editor in Point table studio. Corrections replace the previous scores. Reset scores affects only the selected lobby. Restore reset scores recovers its latest reset and replaces the current results for that lobby.
- Point table studio → select overall, match or final standings. Pick a theme, dimensions and PNG, JPG or PDF. A long leaderboard is paginated. Choose each page and download separately. Custom dimensions allow 600–5000 pixels on each side. Very wide or tall aspect ratios are blocked. Large canvases may need a desktop browser.

## 4. Recognize screenshots

Match entry → Scan screenshots. Select a layout, then upload one to six cropped JPG, PNG or WebP images of the same match, up to 12 MB each. Tesseract.js loads its English recognition model on demand from this app. Images and extracted text are processed in the browser. Only confirmed results and saved player names are included in the workspace.

| Layout | One example line | What happens |
| --- | --- | --- |
| Rank, team, kills | 1 Alpha 5 | Apply placement and kill rules. First place gets the win. |
| Team, total, kills, optional win | Alpha 17 5 1 | Keep the supplied total. |
| Rank, team, win, position, kills, total | 1 Alpha 1 12 5 17 | Keep the supplied total and win. The kills field must be raw kills. |
| Player, kills | Asha 5 | Sum matched players for each team. Enter the totals and winner yourself. |

For player scans, set names in Tournament setup → Player names for OCR. Use distinct names in each lobby. Select the correct field order. Crop out headers, unrelated columns and interface controls where possible. Correct recognized text, compare the draft with the screenshot and choose Use draft. This replaces the current entry box. Verify scores again before pressing Confirm match. English text on high-contrast, single-line rows works best. Stylized names, additional damage columns, player cards or cropped rows may require manual input. This is on-device OCR with roster matching.

## 5. Enable Google and Supabase

Use a dedicated Supabase project for NEXSI. You can skip this section for a guest-only deployment.

1. In the Supabase SQL editor run [001_workspace.sql](supabase/001_workspace.sql) once. This creates the owner-scoped workspace table, policies, grants and revision trigger. It does not require the earlier draft schema.
2. In Supabase Authentication, configure Google as a provider. In Google Cloud create a Web application OAuth client. Add the deployed origin to Authorized JavaScript origins and the exact Supabase callback displayed on the provider page to Authorized redirect URIs. The callback usually looks like https://PROJECT_REF.supabase.co/auth/v1/callback. Enter the Google client ID and secret only in the Supabase provider settings. Add Google test users if applicable.
3. In Supabase Authentication URL Configuration use https://nexsi-ai-scrims-manager.vercel.app as the Site URL for the current production domain. Allow https://nexsi-ai-scrims-manager.vercel.app/dashboard.html and, for development, http://localhost:3000/dashboard.html. Add the exact preview callback separately when testing another origin. If you use another production domain, update the origins and URLs to match.
4. Copy .env.example to .env.local for local builds. Configure these same two variables in Vercel for each appropriate deployment environment before building.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
```

5. Never put the Google secret, service-role key, private Supabase key or database password in public variables, chat, source control or a backup. Both NEXT_PUBLIC values are visible to browsers. If either is missing the app opens in guest mode. Rebuild after changing variables.
6. Test sign-in, importing a guest tournament, saving and reloading on a second browser. Verify another account starts with its own workspace. Google is the only sign-in button in the app. For a Google-only Supabase project, disable unused providers in Supabase as well. Anyone permitted by your Google provider configuration can create their own workspace. This release provides private user accounts, without shared staff roles.

The app reads on sign-in or reload and writes after saves. It does not stream live updates. Failed writes show a retry control. A conflicting revision stops automatic writes. Download a backup of pending changes, reload the current cloud version and re-enter only the edits you want to keep. A restore replaces the entire account workspace. The database caps the JSON document at 8 MiB. Export older events regularly. Guest storage is browser-limited.

[Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)

## 6. Release on Vercel

1. Keep the current production deployment available as a rollback target. Apply this full source tree to a branch in a repository you control. Preserve .git and local environment files. Remove obsolete public/dashboard.html and public/studio.js from the branch. Do not commit node_modules, .next or local secrets.
2. Use the Next.js preset with the folder containing package.json as root, Node.js 24, pnpm install --frozen-lockfile and pnpm build. Leave the output directory on the framework default. Confirm the install log uses the pinned pnpm version.
3. Deploy a preview. Verify /, /dashboard.html, guest persistence on refresh, sign-in, two lobbies, screenshot recognition, match correction, exports and mobile navigation. Use a separate test project for previews when possible.
4. Promote the tested version when ready. Confirm the production domain matches the authentication URLs and that Synced appears after a cloud save. If an issue arises, export any new scores first, roll back to the previous Vercel deployment and retain the new database table. The old build cannot read cloud data.

See [REVIEW.md](REVIEW.md) for verification and remaining risks.
