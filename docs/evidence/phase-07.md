# Phase 07 release audit

The audit covers the local release candidate and the five requirements left open by Phase 06. The [requirements matrix](../REQUIREMENTS.md) has 77 original rows. REQ-078 is a separately validated addendum. The [release procedure](../RELEASE.md) defines the publication and distribution scope.

The Phase 07 local scope is complete. The project owner approved the performance revalidation. The five remaining items involve distribution terms, the approved delivery revision, the public host or evidence of the original estimate transmission. See [release gates](../RELEASE.md#release-gates) for the responsible parties and next checks.

## Open requirements

| ID | Requirement | Local work and remaining condition | Classification |
| --- | --- | --- | --- |
| REQ-001 | Report the effort estimate before starting. | The original estimate was 60–92 contributor hours, or 69–106 with contingency. Phase 02 records preliminary approval of the analysis. The available handoff does not prove that the estimate was transmitted to the evaluator before implementation. Locate the original dated transmission or treat the historical check as open. The estimate assumed one static arena, supplied ship sprites, two Chromium profiles and browser-local services. | Implemented but not fully validated |
| REQ-059 | Provide reproducible mock scenarios, reset, persistence and working published mocks. | Local HTTPS verified real Service Worker reads and writes, scope and reload at `/` and `/pirate-battle/`. The deployed origin and worker remain to be verified after authorization. | Implemented but not fully validated |
| REQ-060 | Use provided visual assets and deliver applicable source attribution and licenses. | The assets are traceable and credited to the supplied package. Confirm distribution rights and the required attribution or license text for each proposed delivery surface. [Distribution scope](../RELEASE.md#distribution-scope). | Partially implemented |
| REQ-073 | Deliver the source, lockfile, assets, mocks, fixtures and tests, runnable from a clean checkout. | Fresh source copies passed the full install, check and browser sequence. The workspace has an unborn `main` branch with no remote. Bind the approved source revision and verify the actual checkout and delivery when authorized. | Implemented but not fully validated |
| REQ-074 | Provide a public URL matching the delivered revision, usable on open and refresh with mocks. | Root and subpath builds passed local HTTPS checks. The public deploy, revision match, availability and external smoke check require authorization and the rights confirmation. | Not implemented |

The 77 original requirements remain classified as **72 implemented and validated, 3 implemented but not fully validated, 1 partially implemented and 1 not implemented**. Local checks reduce the delivery risks for REQ-059 and REQ-073. Their remaining conditions involve the public host or actual delivered revision.

## Clean installation and browser checks

The audit created a new source directory without `node_modules`, dependency optimizer cache, previous builds or reports. It ran the locked install using `npm ci --offline --cache ..` against the project's npm download cache. The existing Playwright Chromium installation supplied the browser. Node 26.13.1 and npm 11.20.0 installed 212 packages. The npm install-script policy printed an MSW notice. The checked-in worker matched the installed MSW worker and worked in both clean builds.

| Check | Outcome |
| --- | --- |
| `npm ci --offline --cache ..` | Passed. |
| `npm run typecheck` | Passed. |
| `npm run lint` | Passed. |
| `npm run build` | Passed. |
| `npm run test:e2e` | 39 passed and 1 skipped in 1.4 minutes. The desktop skip is the touch case that passed on the mobile profile. |

The clean-run HTML report is retained locally for reviewed delivery. A second clean build included only the 24 original images and WAVs directly imported by the app, plus the arena copies and worker in `public`. Its 78 output files matched the standard root build byte for byte. All 521 `reference/` files had matching SHA-256 checksums in the local source and clean copy. [Original checksum manifest](phase-07/reference-sha256.txt) · [Runtime reference inputs](phase-07/runtime-inputs.txt) · [Build integrity](phase-07/build-integrity.json).

## Production HTTPS and base path

On local loopback HTTPS, Chromium trusted only the one test certificate's public-key pin. Both variants used the optimized Vite build, direct entry, a real match and reload. Each registered one real result through MSW, read both lists, then recovered the result and read history after refresh. All five WAV requests loaded. The desktop normal flow logged zero console or page errors. An isolated emulated mobile context recovered from a forced arena asset error and could still play after a ranking error. The normal bundle exposed neither test clock nor profiling hooks.

| Local build | Observed worker scope and API |
| --- | --- |
| Default `/` | Worker in `/`. `POST /api/matches` returned 201 and the ranking and history reads returned 200 through MSW. [Root report](phase-07/https-root/production-smoke.json). |
| `--base=/pirate-battle/` | Worker in `/pirate-battle/`. The same operations were intercepted under `/pirate-battle/api/`. [Subpath report](phase-07/https-subpath/production-smoke.json). |

The ordinary build is static and uses local storage and IndexedDB, with no backend credentials or provisioned service. Local TLS validation covers secure-context behavior. The exact public origin, cache headers, scope and public availability remain release checks.

## Repository and material review

The local workspace has an initialized Git repository with no commits or remotes. The audit kept the lockfile, asset originals, visual baselines and evidence. It reviewed direct dependencies, local tooling and build inputs. No project-supplied credentials or workstation paths were found in the scanned release-facing source and configuration. Raw historical Playwright traces were confirmed to contain workstation paths. These archives, npm caches, `node_modules`, builds, development logs and deployment metadata remain outside the default Git selection. The static output excludes the original package, evidence and source tooling. No accounts, commits, remotes or deployments were created.

The final local documentation check resolved 884 internal links and anchors at the time of the audit. The release-facing text scan reviewed 96 source, configuration and documentation files and found no matching credential or user-profile path signatures. The archive review is separate because nested Playwright traces carry their own data.

## Performance revalidation

The initial profiles ran under concurrent system load. The original measurements are preserved as historical evidence. [Hardware timing](phase-06/performance.json) · [SwiftShader timing](phase-06/performance-swiftshader.json) · [Hardware memory](phase-06/resources.json). The Phase 07 rebuild matched all 78 files in the cached Phase 06 profiling build byte for byte. Changes to the profiler add renderer selection, a renderer check and separate artifact destinations. The simulation, keyboard replay, timer and sampling operations are the same. A full Chromium hardware run and a separate Chromium Headless Shell SwiftShader run use seed 1, 180 active seconds, the default three-second spawn interval, 1366×768 at DPR 1 and five real-clock follow-up restarts. The metrics track ticker callbacks, while the memory check uses post-collection JavaScript heap, backing storage, DOM counters and in-app resource counts.

On 2026-11-28, the two controlled profiles ran sequentially. The known concurrent workload was absent when each run started and ended. Both used Chromium 159.0.8154.6 on Windows 11 Pro with a Ryzen 5 5500. The hardware profile used the same Radeon RX 7600 with ANGLE Direct3D 11. The software profile used the Chromium Headless Shell with ANGLE SwiftShader. Both matches lasted 180 active seconds and finished with 59 points, 90 health, and peaks of 18 entities, two hostile ships and eight projectiles.

| Renderer | Metric | Phase 06 under concurrent load | Phase 07 reference | Change |
| --- | --- | ---: | ---: | ---: |
| Radeon RX 7600 | Mean ticker FPS | 184.38 | 179.91 | −2.43% |
| Radeon RX 7600 | Mean ticker interval | 5.42 ms | 5.56 ms | +2.49% |
| Radeon RX 7600 | p95 ticker interval | 11.50 ms | 5.70 ms | −50.43% |
| Radeon RX 7600 | Maximum ticker interval | 89.10 ms | 16.10 ms | −81.93% |
| SwiftShader | Mean ticker FPS | 26.59 | 34.70 | +30.47% |
| SwiftShader | Mean ticker interval | 37.60 ms | 28.82 ms | −23.35% |
| SwiftShader | p95 ticker interval | 41.90 ms | 32.00 ms | −23.63% |
| SwiftShader | Maximum ticker interval | 52.60 ms | 40.10 ms | −23.76% |

Percent changes use unrounded readings. With hardware acceleration, the mean callback rate was slightly lower and long intervals were shorter. SwiftShader improved and remained below the 60 FPS ticker target on this machine. The comparison uses one run per condition and does not isolate the contribution of other background activity. Ticker counts measure callbacks, while presented frames are outside this test.

### Restart memory

| Renderer | Mean result heap over five cycles | Range in Phase 07 | Phase 07 heap on return to Harbor |
| --- | --- | --- | --- |
| Radeon RX 7600 | 11.118 → 11.172 MiB (+0.49%) | 11.031–11.267 MiB | 11.028 MiB (−0.40% from Phase 06) |
| SwiftShader | 9.426 MiB in Phase 07 | 9.260–9.575 MiB | 9.445 MiB |

Phase 06 has no complete five-cycle memory baseline for SwiftShader. In Phase 07, SwiftShader result heap grew by about 0.315 MiB (+3.40%) from the first result to the fifth and fell to 9.445 MiB on return to Harbor. Both renderer runs had one canvas, one scene root and a fixed set of ticker callbacks and owned textures. After the second result, both showed 159 DOM nodes and 234 JS listeners at each result. Backing storage was about 1.46 MiB. Combat listeners returned to their idle counts, and dynamic battle views cleared on every restart and on return to Harbor. Each run had six unique successful registrations and zero page or console errors. These samples do not establish long-term heap behavior or measure native browser memory or GPU VRAM. The probe retains its frame samples during the memory checks, so absolute heap totals across renderer modes include different amounts of telemetry.

[Comparison data](phase-07/profile/comparison.json) · [Run conditions](phase-07/profile/run-conditions.json) · [Build checksums](phase-07/profile/bundle-sha256.txt) · [Reproduction commands](../TESTING.md#profiling).

- Hardware [performance](phase-07/profile/hardware/performance.json), [frame intervals](phase-07/profile/hardware/frames.csv) and [memory](phase-07/profile/hardware/resources.json).
- SwiftShader [performance](phase-07/profile/swiftshader/performance.json), [frame intervals](phase-07/profile/swiftshader/frames.csv) and [memory](phase-07/profile/swiftshader/resources.json).
