# ADR-004 — Viewport and runtime assets

**Status** — Implemented. Asset distribution terms are pending.

## Context

The full arena and HUD must fit desktop and mobile. Asset variants use inconsistent scale conventions. The original pack does not include an authored map or collision geometry.

## Decision

Use a static island arena, full ship sprites and a compact runtime subset. Separate logical units, CSS pixels and framebuffer density so the full map fits both portrait and landscape. Load individual PNGs directly. The HUD panel uses the dimensions from its matching Retina asset.

## Consequences and verification

A fixed world keeps rendering and collision coordinates aligned. Playwright covers viewport fitting and touch controls in both orientations. Confirm distribution terms before deployment. [Runtime asset provenance](../ASSETS.md) · [Browser verification](../evidence/phase-07-2.md#clean-source-verification).
