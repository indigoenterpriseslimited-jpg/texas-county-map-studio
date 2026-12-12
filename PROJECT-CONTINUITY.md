# Project continuity — Texas County Map Studio

Last reviewed: 2026-12-12. This is the handoff/source-of-truth guide for future conversations and edits. Read this file and the current source code before making changes. **GitHub main, not chat history or downloaded ZIPs, is the authoritative application source.**

## Repositories and publishing boundaries

- **Studio:** `indigoenterpriseslimited-jpg/texas-county-map-studio`, default branch `main`. React / Vite / Electron app. GitHub Actions workflows `.github/workflows/deploy.yml` and `.github/workflows/windows-exe.yml`.
- **Public display:** `indigoenterpriseslimited-jpg/texas-county-public-map`, branch `main`. This is a **different repository**. The Studio's browser Publish action writes `county-data.json` there.
- **Public website:** `https://www.texas-state-r4usa.org/`. The public display must actually load the published JSON and respond to mode changes; updating the Studio alone is not evidence that the website changed.
- Do **not** store GitHub tokens, member names, addresses, JotForms responses, or complete private rosters in either public repository.

## Intended user workflow

1. Maintain the macro-enabled local Excel master workbook, importing/updating JotForms data there.
2. Refresh and save workbook as needed; browser Studio cannot auto-watch a local spreadsheet.
3. Open Studio; choose/import the saved `.xlsm` file.
4. Review County Positions, county counts, district and status assignments, and import warnings.
5. Select a display mode and review legend/preview.
6. Publish **county-level aggregate data only** to the public-map repository using a fine-grained token scoped to the destination repository, Contents read/write. Tokens stay in memory for the session.
7. Verify GitHub commit, public JSON reachability, website display-mode switch, county links/pages, and legend on the live website. If site does not change, diagnose its actual data source, caching and code rather than republishing blindly.

## Required public map modes (current Studio also provides County Positions)

1. Republic Population
2. Districts
3. Representative — Verified / Unverified
4. Status — Reseating / Redeemed / Reinhabited
5. County Positions (operational roster view)

Selecting a mode should update map coloring, legend, and relevant county information **on the public site**. County profile pages and district information must remain available.

## Current code contract (verify before changing)

- Studio entry: `src/App.jsx`; map UI: `src/components/MapEditor.jsx`; CSS under `src/styles`.
- Studio currently imports tab `Main Roster`: row **4** headers; County in column **A**, Position in **E**, person name in **B**. It uses data beginning in row 5, and some member-status logic uses column N.
- `County Status` is read for status/district/redeemed/reseated/verification/reinhabited, with positions currently mapped by numeric column offsets in `src/App.jsx`. **Do not presume these offsets are correct for a revised workbook; check the actual uploaded master workbook first.**
- `publicPayload()` exports schemaVersion 1 with `generatedAt`, `defaultMode`, and county-level entries. `publish()` writes `county-data.json` to the **public-map** repository via GitHub Contents API.
- This repository's `ROSTER-INTEGRATION.md` describes the existing integration. Check it alongside this continuity note.

## Known unresolved items as of 2026-12-12

- User reports changing **Display Map** on the public website does not update what is shown. This has **not** been confirmed fixed.
- User wants the website's **Website display setting** aligned left in its sidebar.
- Earlier problems included studio/public map misalignment, missing county-position page, and publish failures; the code claims some repairs, but they require a live regression check.
- No automatic live sync from the user's computer Excel workbook is implemented.

## Guardrails for future work

- First inspect both repositories' latest `main` files and workflows; avoid replacing entire applications based on stale snippets.
- Keep changes narrowly scoped. Prefer feature branches and PR review for impactful changes; do not silently overwrite published behavior.
- Preserve all 254 Texas counties, original public county profile pages, responsive controls, map legends, and county office details.
- Treat representative verified/unverified and redeemed/reseated/reinhabited as distinct fields. Never infer legal/political status from a member count.
- Maintain confidentiality: only aggregate counts/office occupancy and intentionally public statuses may be published. Sanitize all sample data and issue logs.
- Confirm build success and regression steps after every code change. In a fresh conversation, start with: **“Read PROJECT-CONTINUITY.md and the latest main branch of both Texas map repositories, then continue from the unresolved items.”**

## Release checklist

- [ ] Studio build succeeds
- [ ] Workbook import parses actual master file without column drift
- [ ] All map modes display correct county colors and accurate legend
- [ ] County Positions and county pages still work
- [ ] Publish creates/updates public `county-data.json`
- [ ] Public website actually fetches newly published values
- [ ] Website selector changes map without requiring a re-publish
- [ ] Sidebar alignment and responsive behavior verified
- [ ] No private roster data or token committed
