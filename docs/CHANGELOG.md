# Changelog

## Release review

- Consolidated the evaluator documentation and isolated local tooling, unused source assets and raw report archives from the source selection.
- Centralized match settings validation and handled a local outbox failure separately from a failed registration. Added a browser regression check for retrying the acknowledged match.
- Recorded controlled hardware and SwiftShader profiling, with five memory and restart cycles per mode.

## Browser demo

- Implemented the fixed-step naval battle, WASD and touch controls, collision and combat, seeded enemies, pause, results and restart.
- Added browser-persisted options, audio preferences, ranking and match history through Axios, TanStack Query and MSW.
- Verified desktop and mobile emulation, network recovery, visual baselines and local HTTPS root and subpath builds.
