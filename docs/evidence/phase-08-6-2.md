# Approved UI alignment review

The published mobile release at `6cd60377f89156ba652eda418c41944d43dbb7de` served as the visual comparison. The project owner manually reviewed and approved the changes before the final release.

## Findings and changes

| Surface | Finding | Correction |
| --- | --- | --- |
| Health, Score and Time remaining | The title and digits sat too close to the decorative rails. The icon was aligned against both lines. | The original frame uses separate corner, edge and center slices. Each title is centered and its icon is aligned with the number on the second row. The metric line heights leave clearance inside the frame. |
| Harbor and shared action buttons | Long labels such as Retry registration and Reset mock data encroached on decorative caps. Scaling the entire image also stretched the caps when the label grew. | The shared button uses the atlas label rectangle and fixed decorative caps. The text determines the interior width and stays centered. Primary normal, hover and pressed skins use the same slices. Keyboard focus and disabled styling preserve the button bounds. |
| Options, Instructions, Pause and Match complete | On short landscape screens the dialog could scroll its lower actions behind the decorative rail. | A scrollable content region sits inside the fixed frame with shared gutters. Short landscape uses compact spacing so standard actions remain visible. |
| Ranking and Match History | The scenario selector competed with Reset mock data for width and truncated long labels. | The selector and action wrap as separate items when necessary. The panel uses the same gutter and slice settings as dialogs. Tables retain their own scrolling region. |
| Pause and combat controls | Icons used more than the center area specified by the round button atlas. | The existing artwork stays centered at half the round button size, as specified by the atlas. The cross, triangle, 15% larger hit targets and full 16:9 arena are preserved. |

## Comparison

Captured 11 views at each of nine resolutions before and after the changes. Representative screenshots are linked in the [final release evidence](final-release.md). The views include Harbor, Options, Instructions, Ranking, empty and populated history, pending registration, combat, pause and results. Desktop sizes were 1920 × 1080, 1366 × 768 and 1280 × 720. Phone sizes were 320 × 568, 360 × 640, 390 × 844, 412 × 915, 844 × 390 and 915 × 412.

The focused Playwright checks exercise HUD values including 100 / 100 health, 9999 as a layout stress score and 03:00 remaining. They check the full Registration unavailable label, the pending result actions, keyboard focus, hover, press and disabled geometry. Gameplay, assets, balance and network handlers are unchanged.

## Validation

Typecheck, lint and build passed. The affected Playwright cases in the UI alignment, mobile layout, quality, records and visual suites passed across the targeted runs. This accounts for 24 passed cases and four expected skips restricted to desktop or touch profiles. The visual-only run passed in both profiles. [Full release regression and HTML report](final-release.md).

Updated six intentional baselines for Harbor, results and the full mobile combat layouts. Both arena-only baselines remain unchanged. The local network preview served the revised Options dialog and started a battle in emulated landscape. Service Workers still require a secure context for full records testing on a separate device.
