# Observed UI bug log — Section 11

These issues are visible in the existing Task6 screenshots under `Project/Task6/evidence/final/screenshots/`. The images predate the current Section9/10 integration. Entries describe what the captured pixels show; every item remains **Open / needs retest** against the current integrated build. Do not report these as verified current-build failures until reproduced.

| ID | Severity | Observation and evidence | Fix status | Retest required |
|---|---|---|---|---|
| BUG-01 | Medium | Desktop home category name and description run together in `home-desktop.png` (for example, category labels have no visible gap). | Open | Yes |
| BUG-02 | Medium | Desktop home featured products flow as a long narrow list with excessive empty space instead of a balanced product grid in `home-desktop.png`. | Open | Yes |
| BUG-03 | Low | Product information in the desktop home capture runs price and stock text together in `home-desktop.png`. | Open | Yes |
| BUG-04 | Low | A small stray information marker appears immediately before the home-page description in `home-desktop.png`. | Open | Yes |
| BUG-05 | Low | A second brand label appears below the footer in `home-desktop.png`. | Open | Yes |
| BUG-06 | Medium | Mobile catalogue filter fieldsets use inconsistent native control spacing and alignment in `listing-mobile.png`. | Open | Yes |
| BUG-07 | High | Mobile product cards crowd campaign labels, review stars, and product names together in `listing-mobile.png`. | Open | Yes |
| BUG-08 | Medium | Mobile catalogue price and stock text touch with no readable separation in `listing-mobile.png`. | Open | Yes |
| BUG-09 | Low | Mobile catalogue pagination controls are very small compared with surrounding text in `listing-mobile.png`. | Open | Yes |
| BUG-10 | Medium | Mobile product detail breadcrumb labels render without clear spacing in `details-mobile.png`. | Open | Yes |
| BUG-11 | Medium | The product detail shopping-preview copy appears crowded and reads like prototype guidance rather than a completed customer action in `details-mobile.png`. | Open | Yes |
| BUG-12 | High | The product review area contains sample/approval placeholder copy in `details-mobile.png`, not a real review-state result. | Open | Yes |

## Evidence and next step

The screenshot files are actual browser captures already in the project. Run the 36-case matrix on the current SQL Server integrated build, reproduce or close each item with a current screenshot, and record the fix and retest evidence. No current-build UI fix is claimed in this log.
