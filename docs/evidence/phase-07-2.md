# Final source review

The review covered application code, its architecture, the worker and asset inputs, tests, documentation and the source selection for delivery.

## Code and test changes

- Centralized match settings validation for UI, local persistence and the mock API. Removed a cross-feature dependency on the battle dialogs for formatting time. Ranking and history use the page size returned by the API.
- Removed an unused input method and narrowed internal exports. The game loop, simulation rules, assets and resource ownership use the same values and implementation.
- Distinguished a failed local outbox acknowledgement from a failed registration. The browser regression injects one outbox delete failure, retries through MSW and checks that only one match exists. The stale-response check waits for the earlier request to settle, and the production loading test gates the failed request on the actual loading indicator.

## Source selection

The [runtime input manifest](phase-07/runtime-inputs.txt) identifies the 24 original files needed by Vite. The 44 arena PNGs and the Service Worker remain in `public/`. The full original package, maintenance tooling, intermediate evidence and raw reports are preserved locally. The [release procedure](../RELEASE.md#candidate-contents) identifies what can be staged for approved delivery.

The delivery selection contains `src/`, `public/`, the selected `reference/assets/` paths, `tests/e2e/`, `tests/support/`, `tests/visual/`, the evaluator-facing `docs/` files, `README.md`, `ARCHITECTURE.md`, `index.html`, `.gitignore`, both npm manifests and the Vite, TypeScript, ESLint and Playwright configs. The original challenge brief, unused assets and development operations stay in the local workspace. The approved runtime assets remain subject to the distribution terms.

The review found 44 arena assets matching the runtime catalog and 24 bundled art and audio inputs. Their sizes are 297,240 and 1,751,390 bytes respectively. No runtime asset or dependency was removed. All 521 original checksums matched the [reference manifest](phase-07/reference-sha256.txt). The shipped MSW worker matched the installed dependency's worker.

Removed outdated validation copies, their generated caches, obsolete logs, scratch scripts, temporary TLS credentials and 15 unlinked screenshots with byte-identical retained copies. Preserved the archived HTML reports, necessary traces, six visual baselines and raw profiling files. The evaluator index replaces the operational navigation with direct links to architecture, testing and release evidence. The local agent workflow and full asset inventory remain available separately. The source text and evidence archives were checked for workload identifiers before handoff.

## Clean source verification

The clean directory was assembled from the Git-visible source selection. The installation reused the npm download cache with `npm ci --offline --cache ..` and installed 212 packages using the lockfile. Typecheck, lint and build passed. `npm run test:e2e` recorded 41 passes and one desktop skip in 59.4 seconds. The skipped case exercises mobile multitouch and passed in the mobile project. The outbox recovery regression passed in both profiles. The stricter unused-symbol check also passed. [Reviewed HTML report](README.md) · [Test instructions and visual baselines](../TESTING.md).

## Production checks

Both optimized builds passed with loopback HTTPS. Each check verified direct entry, real-clock play, pause and resume, five audio requests, the expected worker scope, match registration through MSW, ranking and history reads, and recovery after refresh. The normal desktop flow recorded zero console errors. Mobile checks covered asset retry and gameplay access after a ranking error. [Root report](phase-07-2/https-root/production-smoke.json) · [Subpath report](phase-07-2/https-subpath/production-smoke.json) · [Reproduction](../TESTING.md#profiling).

## Performance and remaining release checks

The [controlled measurements](phase-07.md#performance-revalidation) remain the reference for ticker timing and restart memory. The earlier measurements describe concurrent system load and keep their original values. The [release gates](../RELEASE.md#release-gates) record rights, the delivery revision, public verification and historical estimate evidence.

This review affects verification for settings and snapshots (REQ-032, REQ-038), paging and recovery (REQ-050–053, REQ-065), browser evidence (REQ-066, REQ-068), and delivery quality and documentation (REQ-072, REQ-073, REQ-075–077). The local changes do not alter the 77 original classifications.
