# Final release verification

The [MSW worker recovery hotfix](msw-hotfix.md) follows this visual release and records the later records regression.

The final release incorporates the approved alignment changes over `6cd60377f89156ba652eda418c41944d43dbb7de`. The project owner reviewed the changes manually. The review covered nine desktop and phone resolutions. [UI alignment findings](phase-08-6-2.md) · [Public demo](https://pirate-battle-olive.vercel.app/).

## Complete regression

On November 28, 2026, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run test:e2e` passed. Playwright ran 52 cases across the desktop and mobile Chromium profiles. **47 passed, zero failed and five were skipped by design.** Four touch-oriented cases were skipped on desktop, and the desktop pointer and keyboard state case was skipped on mobile. The new alignment cases verified numeric HUD values, long labels, dialog actions and stable button geometry. The six approved visual baselines passed. The two arena-only baselines remain unchanged.

Download and extract the [Playwright HTML report](final-release/evaluator-playwright-report.zip). Open `index.html` with the adjacent `data/` folder in place. The reviewed archive preserves the test results and screenshot attachments and uses repository-relative paths. The passing run generated no failure traces. [Archive SHA-256](final-release/evaluator-playwright-report.sha256).

## Reviewed screenshots

| Surface | Evidence |
| --- | --- |
| Desktop HUD at 1366 × 768 | [Labels, icons and values](final-release/hud-1366x768.png) |
| Ranking at 320 × 568 | [Long selector label and wrapped actions](final-release/ranking-320x568.png) |
| Options at 844 × 390 | [Actions inside the landscape frame](final-release/options-844x390.png) |
| Pending result at 844 × 390 | [Retry, restart and menu actions](final-release/result-pending-844x390.png) |
| Mobile combat | [Portrait baseline](../../tests/visual/chromium-mobile/combat-portrait.png) · [Landscape baseline](../../tests/visual/chromium-mobile/combat-landscape.png) |

## Release artifact

The optimized build contains 78 files. The [SHA-256 manifest](final-release/build-sha256.txt) identifies their contents for comparison with the public deployment. The HTML and Service Worker checks normalize line endings, and the HTML check also ignores empty lines. All other files are hashed as served.

The [historical desktop performance profiles](phase-07.md#performance-revalidation) were measured on the optimized Phase 07 build before the first Git commit and before the mobile and alignment releases. The [profiled bundle checksums](phase-07/profile/bundle-sha256.txt) identify that build.

The [requirements matrix](../REQUIREMENTS.md) retains 75 validated original requirements. The original estimate's transmission remains unverified under REQ-001. Applicable asset distribution terms and licenses still need confirmation under REQ-060.
