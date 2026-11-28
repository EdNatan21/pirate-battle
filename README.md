# Pirate Battle

Pirate Battle is a single-player, top-down naval shooter for desktop and mobile browsers. Pilot a ship through an island arena, evade Chasers and Shooters, and score by sinking enemy ships before time or health runs out.

**Public demo** — [Play Pirate Battle on Vercel](https://pirate-battle-olive.vercel.app/).

## Gameplay

- Navigate around islands that block ships and cannon fire. Use the bow cannon and independent port and starboard broadsides.
- Chasers pursue and ram the ship. Shooters close in and fire within range. Each enemy sunk by the player is worth one point.
- The standard match lasts 120 active seconds with a 3-second spawn interval. Options supports 60–180 seconds and 2–10-second spawn intervals. Each match uses the settings in effect when play starts.
- Pause and resume manually. A loss of focus or a hidden tab also pauses the match. Restart from the results or return to Harbor.
- Compare scores in Ranking and revisit completed matches in Match History. Both lists support pagination. Failed registrations can be retried after reload.

## Controls

| Action | Keyboard |
| --- | --- |
| Move forward | W or Up Arrow |
| Reverse | S or Down Arrow |
| Turn left | A, Left Arrow or Z |
| Turn right | D or Right Arrow |
| Fire front | Space |
| Fire left / right | Q / E |
| Pause | Esc |

Reverse travels opposite the bow at half forward speed. Hold movement, turning and firing together. On phones, steer with the four-button cross and fire with the three-button triangle. Portrait places the controls below the arena. Landscape places them to the sides so the entire arena stays visible. **Options** also stores the **Mute sound effects** preference. Audio loads after Play or Resume. [Phone layouts and device acceptance](docs/evidence/phase-08-5.md).

## Technology and architecture

React handles menus, dialogs, touch controls and the semantic HUD. Strict TypeScript owns the fixed-step simulation. PixiJS draws the live arena and manages textures and display objects. Axios and TanStack Query handle HTTP and query state, and MSW intercepts the requests in a browser Service Worker. Vite creates the static build. Playwright exercises Chromium desktop and mobile emulation. [Architecture and trade-offs](ARCHITECTURE.md).

## Installation and development

The release candidate was checked with Node.js 26.13.1 and npm 11.20.0. Supported Node.js versions are defined in `package.json`. A complete source copy includes the required challenge art and audio inputs. The app requires no environment variables or backend service.

```sh
npm ci
npm run dev
```

Open the URL shown by Vite, normally `http://127.0.0.1:5173/`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite in development mode |
| `npm run typecheck` | Check strict TypeScript |
| `npm run lint` | Run ESLint |
| `npm run build` | Generate static production files in `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run test:e2e` | Run the Playwright browser suite and visual comparisons |

## Production build

```sh
npm run build
npm run preview
```

The deployment artifact is `dist/`, including `mockServiceWorker.js`. Serve it over HTTPS for public access. The default build targets a dedicated site's root. For a project URL under `/pirate-battle/`, build with `npm run build -- --base=/pirate-battle/` and serve the output at the same path. [Deployment and release checks](docs/RELEASE.md).

## MSW mock API

At the site root, `GET /api/ranking` lists comparable scores, `GET /api/matches` lists the browser player's completed matches, and `POST /api/matches` registers a completed match. Paths follow the configured deployment base. Ranking compares the match duration, spawn interval and rules version, and resolves ties by earliest completion and match ID.

To reproduce a timeout after a successful write, select **Timeout after registration** in either data tab, finish a match, reload, open **Last Result** and choose **Retry registration**. The mock service returns the original record. **Registration unavailable** fails before writing. Switch to **Success** and retry from the result or Match History. **Reset mock data** restores fixtures and the Success scenario while retaining pending retries and local options. [All network scenarios](docs/TESTING.md#network-scenarios).

## Testing

```sh
npx playwright install chromium
npm run test:e2e
```

The suite writes its HTML report to `playwright-report/index.html` and retains traces on failure. It covers gameplay, reset and persistence, touch input, failure recovery and visual baselines. [Test and profiling commands](docs/TESTING.md) · [Final regression and HTML report](docs/evidence/final-release.md).

## Performance and known limitations

The 180-second Phase 07 desktop profile measures Pixi ticker callbacks and their intervals in headless Chromium. The measurements came from the optimized Phase 07 build before the first Git commit. Its bundle checksums identify the profiled revision. [Profiling and scope](docs/evidence/phase-07.md#performance-revalidation) · [Profiled build checksums](docs/evidence/phase-07/profile/bundle-sha256.txt).

| Controlled benchmark reference | Ticker FPS | Mean interval | p95 interval |
| --- | ---: | ---: | ---: |
| Radeon RX 7600 with ANGLE Direct3D 11 | 179.91 | 5.56 ms | 5.70 ms |
| ANGLE SwiftShader | 34.70 | 28.82 ms | 32.00 ms |

- Local rankings and match history are specific to the browser and deployment origin. Other captains are fixtures.
- Mobile verification used Chromium emulation. The performance comparison used desktop Chromium.
- The hardware profile exceeded the 60 FPS ticker target. SwiftShader stayed below it on the reference machine.
- The memory check samples post-collection JavaScript heap, backing storage, DOM and game resources across restarts. It does not measure GPU VRAM or total browser-process memory.

## Asset attribution

Jungle Gaming supplied the art and audio through its official Pirate Battle challenge repository. The asset inventory records the runtime files and the distribution terms that still need confirmation. [Official challenge assets](https://github.com/junglegaming/game-developer-challenge/tree/main/assets) · [Asset inventory](docs/ASSETS.md) · [Distribution scope](docs/RELEASE.md#distribution-scope).
