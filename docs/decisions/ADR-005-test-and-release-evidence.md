# ADR-005 — Deterministic verification and release evidence

**Status** — Implemented for local verification.

## Context

The challenge requires real browser controls, seeded and time-controlled tests, visual baselines, optimized profiling and a functioning public build with mocks.

## Decision

Use Playwright Chromium desktop and mobile profiles, scoped observation, active-clock control and shared MSW scenarios. Capture visual baselines on a fixed browser and OS. Record the controlled profiling environment and keep production verification separate from the development test clock.

## Consequences and verification

The browser-mode worker exercises the network paths during E2E and demonstration. The optimized preview verifies worker scope and reload over loopback HTTPS. The public host verification remains a release check. [Testing](../TESTING.md) · [Release procedure](../RELEASE.md#authorized-release-procedure).
