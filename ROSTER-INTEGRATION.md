# Texas Roster integration (December 2026)

The Studio imports the **local** Texas Roster workbook (.xlsm or .xlsx). It requires a worksheet called `Main Roster` with row 4 headers, County in A, Name in B, and assigned Position in E. The `County Status` worksheet supplies manual operational status (column B), district (column K), redeemed (L), and reseated (M). Other office flags are recomputed from **assigned Position**, not the JotForm interest field.

## Display modes

Representatives; redeemed/reseated; member totals; districts; and county office occupancy. Legends change with the chosen mode. The Studio retains only county-level aggregate values in browser localStorage and exports a public JSON file without roster contact details.

## Publishing

Importing the spreadsheet is **not** automatic file watching or publishing. Click Import after saving a local Excel change. Download the reviewed county-level JSON to publish separately. The public map website is a separate repository; this change does not automatically modify that site.

## Geographic data

The studio attempts to load 254 Texas county shapes from a public GeoJSON over the network. Its previous built-in preview contains only 20 placeholder counties and is not a complete/offline geographic boundary source. If the external feed is unreachable, a warning displays.

## Workbook side

The provided updated .xlsm workbook has formula-driven county status C:H, I, N:O and a public-safe `Map Export` tab. County Status B and K:M remain user-maintained designations. Existing county/position worksheets were preserved with their VBA refresh workflow; their existing Refresh All mechanism is separate from the new formula-driven County Status tab. Excel must recalculate formulas; use a macro-enabled Excel application to test the existing macro after opening the updated workbook.

## Important

Do not push a full .xlsm roster, personal contact information, GitHub credentials or access tokens into a public GitHub repository.
