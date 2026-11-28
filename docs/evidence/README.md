# Verification evidence

- [MSW worker recovery hotfix](msw-hotfix.md) records the production 404 diagnosis and regression coverage.
- [Final release verification](final-release.md) lists the full regression, build checksums, reviewed screenshots and the current [Playwright HTML report](final-release/evaluator-playwright-report.zip).
- [Previous mobile release verification](phase-08-7.md) records physical phone acceptance, the full desktop and mobile regression, representative screenshots and the [downloadable Playwright HTML report](phase-08-7/evaluator-playwright-report.zip).
- [Phase 08.4 public release validation](phase-08-4.md) records the previous production build comparison, clean GitHub clone, public Playwright flows and MSW recovery.
- [Release verification](phase-07.md) records the original requirement audit, production HTTPS checks and the controlled performance and memory profiles.
- [Final source review](phase-07-2.md) records the selected-source install, test suite and production checks after cleanup.
- The [historical Phase 07.2 Playwright report](phase-07-2/evaluator-playwright-report.zip) records 41 passes and one desktop skip for the previous source review. [SHA-256 checksum](phase-07-2/evaluator-playwright-report.sha256).
- The [visual baselines](../../tests/visual/) cover menu, arena and result on both profiles, plus the full mobile combat layout in portrait and landscape.
- The [hardware profile](phase-07/profile/hardware/) and [SwiftShader profile](phase-07/profile/swiftshader/) are historical desktop measurements from the optimized Phase 07 build before the first Git commit. Its [bundle checksums](phase-07/profile/bundle-sha256.txt) identify that build. The release verification describes the conditions and limitations.

See [testing](../TESTING.md) for reproduction and [release preparation](../RELEASE.md) for distribution scope.
