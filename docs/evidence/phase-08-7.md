# Final mobile release verification

This release builds on `5f4c9f091bb907b95015b49728a30728bfe5f3b8`. The approved changes expand the full mobile arena, place the movement controls in a cross and the weapons in a triangle, and enlarge the touch targets and original icons by approximately 15%. Desktop keyboard bindings, combat rules, assets and the mocked API are unchanged. The 1920 × 1080 desktop comparison was byte-identical. [Layout measurements](phase-08-5.md).

## Physical phone acceptance

The project owner manually tested and approved the final local mobile layout and enlarged controls on a physical smartphone. The automated checks and screenshots below were captured in Chromium emulation.

## Full browser regression

On November 28, 2026, `npm run typecheck`, `npm run lint`, `npm run build` and the complete `npm run test:e2e` suite passed. Playwright reported 43 passes, zero failures and three expected desktop skips. The three skipped touch cases passed in the mobile profile. The suite covers desktop gameplay, six phone sizes, both control formations, touch sizing, simultaneous inputs, cancellation, rotation, pause and resume, match completion and restart, ranking, history, registration, persistence, retry and visual baselines.

Extract the [Playwright HTML report](phase-08-7/evaluator-playwright-report.zip) and open `index.html` with the adjacent `data/` folder in place. The reviewed report preserves all 27 screenshot attachments and uses repository-relative paths. The passing run generated no failure traces. [Archive SHA-256](phase-08-7/evaluator-playwright-report.sha256).

## Final mobile captures

| Layout | Evidence |
| --- | --- |
| Narrow portrait, 320 × 568 | [Arena and controls](phase-08-7/gameplay-320x568.png) |
| Portrait Chromium phone profile | [Combat baseline](../../tests/visual/chromium-mobile/combat-portrait.png) |
| Landscape, 844 × 390 | [Combat baseline](../../tests/visual/chromium-mobile/combat-landscape.png) |

All 521 original reference files matched their recorded SHA-256 hashes. The [build fingerprints](phase-08-7/build-sha256.txt) describe the locally validated production artifact. Text fingerprints for the HTML and Service Worker normalize line endings, and the HTML fingerprint also ignores empty lines. Other files are hashed as-is.

## Evidence scope

The [Phase 07 profiles](phase-07.md#performance-revalidation) remain the historical desktop performance reference. They predate this mobile release and do not measure current mobile performance. The [requirements matrix](../REQUIREMENTS.md) retains 75 validated original requirements, REQ-001 awaiting historical proof and REQ-060 awaiting confirmation of distribution terms. All supplied asset credit is preserved.
