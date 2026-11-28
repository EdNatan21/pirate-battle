# Testing and verification

Run `npm run test:e2e` from the workspace with Chromium installed for Playwright. The suite covers arena loading, responsive layouts, combat, lifecycle, keyboard and touch, audio, network behavior and visual comparisons in desktop and emulated mobile Chromium. The development harness controls seed and active time while inputs go through the game controls. The Playwright Vite server has a separate dependency cache. [Final regression](evidence/final-release.md) · [Phone layout verification](evidence/phase-08-5.md).

## Harness and isolation

Use Playwright with Chromium desktop and a mobile touch profile. Isolate localStorage, IndexedDB, scenario selection, service worker state and fixtures across cases. Reuse the browser context within a refresh recovery test so persistence is exercised. Use a repeatable seed and a controllable active-time clock. Observation may expose game state for assertions while inputs, collisions, rules and rendering stay real. Use the keyboard and touch surfaces to drive combat.

The records tests select faults through the UI and use shared MSW handlers. The browser worker stays enabled for those paths. Asset failure tests intercept the arena texture separately and exercise the normal retry. Successful browser paths check for unexpected console and page errors.

The worker recovery case stops the Chromium worker process after MSW starts while leaving the page, registration and storage intact. It checks a fresh history read, an idempotent retry after an intentional post-write timeout, and one confirmed row after refresh. [Worker recovery evidence](evidence/msw-hotfix.md).

## E2E coverage

Section 8 of the challenge brief defines these twelve scenarios.

| Case | Browser flow | Acceptance check |
| --- | --- | --- |
| E01 | Navigate and edit both options | Invalid values receive useful errors and valid values survive refresh. |
| E02 | Observe loading, induce asset failure and retry | Failed load prevents battle startup and retry loads required art. |
| E03 | Start, move, turn, contact bounds and an island | Real controls move the ship and collision stops movement in the expected coordinates. |
| E04 | Fire front, left and right under controlled time | Count projectiles, detect hits and cooldowns, and award score once. Include obstacle shielding. |
| E05 | Play with seeded Chaser and Shooter spawns | Verify intervals, safe sites, pursuit, impact and attack range. |
| E06 | End by duration and by health depletion, then restart | Both terminal causes stop the simulation and restart restores starting state. |
| E07 | Pause manually, blur and hide the tab | Active time and cooldowns freeze, no commands accumulate, and resume requires explicit action. |
| E08 | Open a completed result and refresh | Score, played time, reason and record state restore from the completed result. |
| E09 | Abandon, navigate repeatedly, use touch controls | No abandoned entry. Lifecycle stays clean. Touch movement and fire can be simultaneous. |
| E10 | Open, paginate and revisit both data tabs | Fields, loading, empty, retryable errors and background refresh behave correctly. |
| E11 | Register and recover a pending submission after refresh | Both tabs update after success. Pending data survives refresh and permits another battle. |
| E12 | Retry after post-commit timeout and reorder read responses | One entry per view for the match and current data remains authoritative. |

## Network scenarios

| Scenario | Setup and evidence |
| --- | --- |
| Success, empty, multi-page | Seed deterministic fixtures. Verify rank, history and page boundaries. |
| Fixed/variable latency, reordering | Slow responses wait 650 ms. Variable latency cycles 210, 55 and 410 ms by page. Out-of-order responses delay odd pages by 720 ms and even ones by 80 ms. A stale response cannot update the current page. |
| Timeout before write, connection failure, HTTP 4xx/5xx | Present actionable feedback and verify retry policy based on failure type. Gameplay and settings remain available. |
| Failed ranking or history read | Fail each resource separately and prove other flows still work. |
| Commit followed by timeout | Persist by stable match ID before delaying 2.5 seconds, beyond the 1.7-second request timeout. Reload and resubmit to recover the same record. |
| Unavailable at match end | Fail before mock write, persist the client queue, recover later and confirm both views. |
| Failed local acknowledgement | Confirm the record, fail the outbox delete once and retry with the same match ID. Verify one history row. |
| Reset | Restore the Success fixtures and clear mock confirmations. Retain pending results and allow resubmission of the latest local match. Ignore responses from earlier generations. |

## Visual regression

The menu, a seeded arena, a registered result and the complete portrait and landscape phone combat views have baselines in `tests/visual/` for both Chromium profiles. They use Chromium 159 on Windows, a fixed device profile, CSS screenshot scale, seed 1, fixed simulation steps and the Success mock. Review diffs before updating a baseline. To update after an intended change, run `npm run test:e2e -- tests/e2e/visual.spec.ts --update-snapshots=changed`, then rerun the suite normally.

## Profiling

Use the optimized build from the repository root. Close known concurrent workloads and finish the E2E suite before profiling. Run the hardware and SwiftShader profiles sequentially and keep their outputs separate from historical evidence.

```sh
npm run build -- --mode profile --outDir node_modules/.cache/pirate-profile --emptyOutDir
node tests/support/profile.mjs hardware
node tests/support/profile.mjs swiftshader
```

The probe selects a fixed seed and replays a recorded sequence of keyboard events. The ordinary Pixi ticker, real browser elapsed time and game rules determine the outcome. The profiler collects three active minutes of frame intervals, enemy and projectile counts, and transient effects. The standard release bundle does not attach the observer.

The probe finishes five additional real-clock matches per renderer and samples JavaScript heap, DOM counts and lifecycle resources. Pixi stays mounted for the Harbor preview. Reports default to `test-results/profile/<renderer>/`. Supply an optional second argument to redirect output. See [Phase 07 verification](evidence/phase-07.md#performance-revalidation) for the comparison and scope.

To exercise the normal preview, run `npm run build` and `node tests/support/production-smoke.mjs`. For a subpath, build with `--base=/pirate-battle/`, pass `/pirate-battle/` as the first probe argument and optionally specify a report directory as the second. To run those checks under loopback HTTPS, set `PIRATE_SMOKE_TLS_DIRECTORY` to a temporary directory containing `cert.pem` and `key.pem` for an IP SAN of `127.0.0.1`. The probe pins that certificate's public key in its isolated Chromium process. Keep the test key outside the delivery artifact.

## Evidence and release checks

For each run record the requirement and task IDs, command, revision, profile, scenario, seed, result and artifact location. Publish or attach the HTML report, traces of observed failures, reviewed baselines, and profiling files through the authorized delivery workflow. Store links under [evidence](evidence/README.md). Distinguish absent evidence, an unrun test and a failed run.

For the release, build and run from a clean checkout, verify public open and refresh over HTTPS, confirm worker scope and actual mocked reads and writes, and check normal flows for unexpected errors. Match test and profiling evidence to the delivered revision.
