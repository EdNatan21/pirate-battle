# Pirate Battle architecture

The [requirement matrix](docs/REQUIREMENTS.md), [decision records](docs/INDEX.md#decisions) and [release verification](docs/evidence/phase-07.md) provide the implementation and delivery checks.

## Runtime

Vite serves the application, React runs in Strict Mode, and the battle feature loads the PixiJS host on demand. The logical world is 960×540 and canvas pixel density is capped at 2×. PixiJS displays the initial arena before Play. A shared texture lease reuses assets and releases them after the final owner leaves.

## Module boundaries

| Path | Ownership |
| --- | --- |
| `src/app/` | Application shell and global styles |
| `src/features/battle/` | Harbor navigation, options, instructions, pause, controls, HUD and match results |
| `src/game/{config,simulation}/` | Typed balance values, clock, entities, collisions, combat, AI, score and outcome |
| `src/game/{input,rendering,assets,audio}/` | Action adapters, PixiJS lifecycle, render objects, texture catalog and gesture-gated sound |
| `src/features/match-records/`, `src/integrations/{api,mocks,storage}/` | UI queries, Axios, MSW, records and persistence |
| `public/assets/`, `public/mockServiceWorker.js` | Runtime arena copies and the worker included in the build |
| `tests/{e2e,support,visual}/` | Browser flows, setup, profiling scripts and reviewed baselines |

Dependencies point from UI and adapters toward typed boundaries. The simulation imports neither browser presentation nor network infrastructure. Continuous combat state stays in the simulation, UI state in React, and remote query state in TanStack Query.

## Simulation and input

The PixiJS ticker drives an accumulator at 60 fixed simulation steps per active second. It processes at most 12 steps per render and carries any remaining time forward. Pause or restart clears pending time and held controls. The simulation freezes a validated settings snapshot, uses a seeded spawn generator and resolves player movement and shots before surviving enemy updates. Defeat takes precedence when health reaches zero on the same step as time expires.

Keyboard and pointer handlers write to a shared action state. Forward and reverse cancel when held together. Reverse applies a signed displacement with the same hull collision solver and has its own configured speed. Turning and weapons are independent. Held actions are cleared on cancellation, blur, tab visibility loss, or gameplay exit. Gameplay keys are captured only in the active context.

The two islands share tile extents with their rounded collision shapes. Ships use three overlapping circles along the hull. Fast projectiles sweep their full travel segment against rounded terrain and eligible hulls. The nearest contact consumes the shot. Enemy steering uses authored water waypoints to detour around islands, and the spawn selector checks both terrain and distance from living ships. A completed match produces one typed result. Abandonment discards the active battle without producing a result.

The simulation owns the player and arrays for enemies, projectiles and transient effects. It removes dead or expired entities during the step. The renderer reconciles display objects by entity ID and releases their children when they disappear. The fixed-step clock and seeded spawn sequence let tests replay the same inputs on the same steps. Real matches use a new seed and ordinary elapsed time.

## Presentation and resource ownership

React hosts the PixiJS canvas and sends start, pause, resume, restart or exit commands. The runtime publishes a new HUD snapshot when the score, displayed second, player health, phase or result changes. PixiJS renders positions, rotations, damage states, effects and health indicators from the live simulation. React keeps the HUD values available in the DOM.

The canvas fits the logical arena to the available CSS size and keeps framebuffer density separate from world units. The host starts from a checked catalog, exposes loading and retry, and ignores stale asynchronous completions. Pausing or finishing stops the ticker and disposes play-specific listeners. Restart and return to Harbor discard the old battle and clear its rendered entities. The Harbor preview keeps one mounted renderer and texture lease for reuse. Host disposal removes the canvas, observers and ticker, then releases the owned textures after the final lease closes. The arena tests exercise successful and interrupted initialization under React Strict Mode.

On phones, CSS fits the whole 16:9 world and positions the steering cross and weapon triangle outside it. Rotating the device remounts the held-button controls so their cleanup clears active touches. The PixiJS canvas and simulation stay mounted. [Viewport and runtime asset decision](docs/decisions/ADR-004-viewport-and-assets.md).

Battle effects carry optional sound cues. The runtime sends each cue to the battle screen's audio adapter, which opens Web Audio from Play or Resume, bounds overlapping voices and handles errors separately from gameplay. The audio adapter stops voices on pause or exit and closes on mute or owner disposal. The browser stores the preference separately from the match settings used for ranking.

## Match records and persistence

The mock API exposes `GET /api/ranking`, `GET /api/matches`, and `POST /api/matches`. The shared result contract includes match and player IDs, completion date, score, active duration, end reason and settings snapshot. Ranking compares session time, spawn interval and the rules version. It sorts by descending score, then ascending completion time and match ID. History filters by player ID and sorts by most recent completion, with match ID as the final tie-break.

Options, local player ID and a latest-result fallback use localStorage. IndexedDB atomically updates the latest result and the outbox before submission. The mock's confirmed table has a unique match ID and the POST uses it as the idempotency key. The client removes an outbox item after acknowledgement. A timeout after commit or a failure to clear the local outbox leaves the item retryable. The next POST returns the existing record. Both views read the same confirmed table. Pending entries stay accessible in Match History while a new battle is available.

Axios executes HTTP. TanStack Query manages reads, completion mutations, cache, loading, empty and error states, background refresh, bounded read retries and invalidation. Query keys include page, configuration or player, and scenario state. Axios consumes the query abort signal. On acknowledgement, the client cancels old reads before invalidating both views. Reopening a tab also refetches it. Game and settings remain available during network failures.

## MSW and deployment

The optimized build ships the same worker, handlers, fixtures and scenarios used in development. The first API operation lazily starts the worker. Each operation renews client activation and waits for the controlling worker to acknowledge it. This restores interception when the worker process has restarted while the page remains open. A shared handshake covers concurrent callers. Gameplay startup is independent. Reset cancels old reads, clears mock confirmations and restores the Success fixtures while preserving pending work. Vite's base path prefixes worker registration, arena assets, Axios and the worker's handler paths. A dedicated HTTPS site uses the default `/` base. A project URL needs an explicit matching subpath build. [Worker recovery evidence](docs/evidence/msw-hotfix.md) · [Release procedure](docs/RELEASE.md).

## Verification and limitations

Use [the test strategy](docs/TESTING.md) for seeded state, active-time control, keyboard and touch, isolation, visuals, and profiling. The testing seam may advance the actual simulation and observe state. Combat tests must exercise normal inputs and collision rules.

Touch layouts support portrait and landscape in emulated Chromium. Enemy detours can take a wide turn near islands because steering uses a small waypoint set. Browser-mocked records remain local to the browser and origin. Reusing one harbor renderer avoids an asset reload on each match and keeps a live canvas and textures resident between matches.

Profiling measures intervals between Pixi ticker callbacks in an optimized build, including contention on the browser main thread. These callback rates do not measure compositor presentation or a physical display's refresh. SwiftShader is documented independently from the hardware run. Post-collection memory samples cover JavaScript heap, backing storage, DOM and selected lifecycle counters during five restarts. Native browser and GPU allocations are outside this measurement. [Reference profile and comparison](docs/evidence/phase-07.md#performance-revalidation).
