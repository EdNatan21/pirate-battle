# Mobile layout verification

Compared the local mobile changes with the approved application at `5f4c9f091bb907b95015b49728a30728bfe5f3b8`. Chromium used identical seeded combat frames and CSS-pixel screenshots. The old shell margins, title, height reservation and short-landscape side columns reduced the canvas available to the game.

| Viewport | Canvas before | Canvas after | Area change |
| --- | ---: | ---: | ---: |
| 320 × 568 | 286 × 161 | 310 × 174 | +17.1% |
| 360 × 640 | 326 × 183 | 350 × 197 | +15.6% |
| 390 × 844 | 356 × 200 | 380 × 214 | +14.2% |
| 412 × 915 | 377 × 212 | 402 × 226 | +13.7% |
| 844 × 390 | 464 × 261 | 546 × 307 | +38.4% |
| 915 × 412 | 503 × 283 | 617 × 347 | +50.4% |
| 1920 × 1080 | 1118 × 629 | 1118 × 629 | 0% |

The desktop gameplay captures are byte-identical. The mobile canvas retains the full 960 × 540 world and the same proportional artwork. No measured viewport had horizontal page overflow. Portrait uses the available width and keeps the labeled controls below the arena. Landscape reserves side lanes so controls never cover ships, projectiles or islands. The upper HUD keeps its artwork, labels and Pause control.

## Browser checks

`npm run typecheck`, `npm run lint` and `npm run build` passed. The final `npm run test:e2e` run passed 43 cases. Chromium skipped three desktop instances of touch-only cases that passed on the mobile profile.

The phone regression verifies the two formations, nonoverlapping touch targets of at least 44 × 44 CSS pixels and no arena occlusion across six phone sizes. It uses real Chromium touch contacts for forward with turning and front fire, and reverse with turning and both broadsides. It checks touch cancellation, live rotation without replacing the canvas, pause and resume, and fresh input after release. The navigation regression includes the small-phone menu and dialogs alongside the existing desktop and mobile viewports.

Only the mobile arena and result baselines were updated after reviewing the larger frame and safe-area dialog width. The menu baseline and desktop baselines remain the approved versions. The local before/after screenshots and dimensions are in `.npm-cache/phase-08-5/`.

## Physical device acceptance

The project owner manually tested and approved the final local layout and enlarged controls on a physical smartphone. This acceptance is separate from the controlled Chromium captures and touch regression. Portrait remains limited by the width of the full 16:9 world, so tall screens retain vertical space around the battle and its controls.

## Control size refinement

The follow-up increased the width and height of touch targets and the original icons by approximately 15% in all six phone viewports above. At 390 × 844 a target measures 58.3 × 71.2 CSS pixels with its label. At 844 × 390 it measures 50.6 × 50.6 CSS pixels. The cross and triangle use staggered rows in the original landscape lanes. Portrait limits target size when the available width and safe-area margins require it. Playwright measured at least four CSS pixels between hit targets at each tested size.

The canvas and HUD dimensions match the prior measurements, and the 1920 × 1080 desktop capture is byte-identical to the previous local capture. The taller portrait controls move the centered layout slightly upward. Updated the portrait arena crop and added full mobile combat baselines for portrait and landscape after reviewing the captures. The refined comparison screenshots are in `.npm-cache/phase-08-5/refined/`. The revised controls were also verified through the existing LAN development server.
