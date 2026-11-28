# Verification evidence

- [Public release validation](phase-08-4.md) records the production build comparison, clean GitHub clone, public Playwright flows and MSW recovery.
- [Release verification](phase-07.md) records the original requirement audit, production HTTPS checks and the controlled performance and memory profiles.
- [Final source review](phase-07-2.md) records the selected-source install, test suite and production checks after cleanup.
- The [Playwright HTML report](phase-07-2/evaluator-playwright-report.zip) records 41 passes and one desktop skip. Extract the ZIP and open `index.html` with the adjacent `data/` folder in place. The evaluator copy uses a repository-relative test path in place of the workstation path and preserves all 26 screenshot attachments. The final run had no failures and generated no failure traces. Compare the archive with its [SHA-256 checksum](phase-07-2/evaluator-playwright-report.sha256).
- The [six visual baselines](../../tests/visual/) cover the menu, arena and results in desktop and mobile Chromium.
- The [hardware profile](phase-07/profile/hardware/) and [SwiftShader profile](phase-07/profile/swiftshader/) include frame samples, performance summaries and resource measurements. The release verification describes the conditions and limitations.

See [testing](../TESTING.md) for reproduction and [release preparation](../RELEASE.md) for distribution scope.
