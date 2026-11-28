# ADR-002 — Static app, simulation and rendering

**Status** — Implemented.

## Context

The challenge requires React, PixiJS, strict TypeScript, authored collision and combat rules, and frame-rate independence. The project is a small browser-only game.

## Decision

Use Vite for a static build and host a PixiJS v8 application in React. Use a pure TypeScript fixed-step simulation and geometric collisions with swept projectile tests. Update the semantic UI from coarse snapshots.

## Consequences and verification

The seeded clock supports repeatable combat tests. The host owns asynchronous initialization, ticker cleanup and the texture lease. See [runtime architecture](../../ARCHITECTURE.md#presentation-and-resource-ownership) and [browser verification](../evidence/phase-07-2.md#clean-source-verification).
