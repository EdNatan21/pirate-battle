# ADR-004 — Viewport and runtime assets

**Status** — Implemented. Asset distribution terms are pending.

## Context

The full arena and HUD must fit desktop and mobile. Asset variants use inconsistent scale conventions. The original pack does not include an authored map or collision geometry.

## Decision

Use a static island arena, full ship sprites and a compact runtime subset. Separate logical units, CSS pixels and framebuffer density so the full map fits both portrait and landscape. Load individual PNGs directly. The HUD panel uses the dimensions from its matching Retina asset.

On coarse-pointer phones, active play uses safe-area edges and the dynamic viewport height with a viewport-height fallback. Portrait gives the full 16:9 map the available width and places the steering cross and weapon triangle below it. Short landscape layouts place those controls in side lanes outside the map and keep the HUD above it. The title stays available to assistive technology during play. The existing HUD and button art are retained. The touch targets are approximately 15% larger than the first phone layout at the tested sizes, with staggered rows keeping them outside the arena in landscape.

## Consequences and verification

A fixed world keeps rendering and collision coordinates aligned. Tall portrait screens have unused height because the entire wide map must remain visible. An orientation change releases held button actions and keeps the mounted PixiJS canvas. Playwright covers viewport fitting and touch controls in both orientations. Confirm distribution terms before deployment. [Runtime asset provenance](../ASSETS.md) · [Phone layout verification](../evidence/phase-08-5.md).
