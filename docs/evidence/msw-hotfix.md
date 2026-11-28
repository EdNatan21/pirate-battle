# MSW worker recovery hotfix

## Production diagnosis

On revision `77ab8e3bad9a1350d38f39758a764d7bfc9ff9aa`, a fresh isolated session read Ranking with HTTP 200 from MSW. Stopping the Chromium worker process while leaving the page open reproduced both reported failures with Success selected. The registration still showed an activated controller at the root scope. Match History and Ranking received HTTP 404 from Vercel with `x-vercel-error: NOT_FOUND` and no Service Worker response. A direct request to the static host without a worker returned the same code. Refresh in the same browser context restored interception. [Observed responses and worker state](msw-hotfix/production-before.json).

MSW 2.15.0 keeps its activated client IDs in the worker process. Restarting the process empties that set. The application's cached startup promise was already fulfilled, so later records requests reached Axios without reactivating the page. The worker bypassed them, and the static host has no records API endpoints.

## Correction

The existing lazy setup now renews MSW's `MOCK_ACTIVATE` handshake before each records operation and awaits `MOCKING_ENABLED` from the controlling worker. Concurrent calls share the same in-flight handshake. A timeout releases the listener and gives the UI its usual service error if activation fails. In-page fallback keeps its existing behavior when MSW has no worker registration.

The worker script, handlers, API paths, IndexedDB schema, idempotency key and gameplay are unchanged. Confirmed records, pending results and options remain in the existing browser storage. A normal reload updates older pages to the fixed application bundle.

## Regression

The new Chromium test failed on the previous code when the history response bypassed the worker. It stops the worker without changing the controller, exercises a fresh read, completes a match under the intentional post-write timeout, stops the worker again and retries with the same idempotency key. After refresh, it verifies one history row and an empty pending queue.

Typecheck, lint and the Vite production build passed. The full Playwright run finished with 49 passed, 5 profile-specific skips and zero failures. The new regression passed in both Chromium profiles.
