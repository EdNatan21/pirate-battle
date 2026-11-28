# ADR-003 — Match records and idempotent recovery

**Status — Implemented for the browser demo in Phase 05.**

## Context

The ranking and history must use simulated REST and remain consistent after refresh, retries and timeout following a successful mock write.

## Decision

Use typed REST contracts, Axios and TanStack Query with MSW. Store options and identity in localStorage and the latest result, outbox and confirmations in IndexedDB. Persist pending results before submission and reuse the match ID as the idempotency key. Both views derive from confirmed records. Ranking groups by the rules version and the two frozen match settings.

## Consequences and verification

Records persist for the app's browser origin. The game remains usable when requests fail. The [test plan](../TESTING.md#network-scenarios) covers retries after a pre-write failure, a post-write timeout and a failure to clear the local outbox, as well as stale reads.
