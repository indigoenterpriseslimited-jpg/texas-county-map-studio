# Texas County Map Studio — publishing and county position workflow

## What was repaired

- The Studio preview now embeds the **existing 254-county public map**, instead of attempting to draw a separate and inconsistent county geometry dataset.
- Its **County Positions** view shows one row per county, membership totals, Representative, Chief Justice, Associate Justice seats, Clerk, Sheriff, District, Redeemed and Reseated values.
- The public map retains its original county profile pages and office listings. A new data overlay updates occupancy without deleting the original district list, county census fields or county profiles.
- The public website has a display-mode selector and mode-specific legend.
- A GitHub Pages workflow deploys the Studio from `main`. In repository **Settings → Pages**, select **GitHub Actions** as the build/deployment source if necessary.

## Excel import and publishing

1. Save the master `.xlsm` workbook locally.
2. Open the deployed Studio and **Import Master Roster**.
3. Use **County Positions** to review calculated office occupancy. Check any warnings.
4. Inspect the preview, then choose **Publish to Public Website**.
5. For browser publishing, use a fine-grained GitHub token with **Contents: Read and write** on the **texas-county-public-map** repository only. Paste it into the password field for that session. The token is held only in the running page's component state and is never inserted into a commit, exported dataset or localStorage.
6. Confirm publication. The Studio writes `county-data.json` on the `main` branch of the public map repository. The public website fetches that file at load time.
7. Check the live site after GitHub Pages updates. Repeat import and publication after subsequent roster edits.

Browser-only tools cannot monitor an Excel file on your computer; auto-sync on save is not implemented. If you do not want to provide a publishing token, select **Download Public County JSON**, then add `county-data.json` through the GitHub web interface.

## Separation and privacy

The private roster file is never uploaded into the public map repository by Studio. Only county name, assigned office *occupancy* (not member identities), status, district, and numeric county membership totals are published. Do not publish personal roster contact fields. County "Redeemed", "Reseated" and district fields are manual, not inferred from office assignment.

The current public map already had a rich county office profile and the Studio previously had a limited placeholder map implementation. The repair deliberately preserves the original public profiles rather than replacing the map with synthetic geometry.
