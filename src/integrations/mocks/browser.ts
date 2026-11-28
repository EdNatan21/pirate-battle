import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

let starting: Promise<unknown> | undefined;

export function startMockApi() {
  starting ??= setupWorker(...handlers).start({
    onUnhandledRequest: 'bypass',
    quiet: true,
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  }).catch((error: unknown) => {
    starting = undefined;
    throw error;
  });
  return starting;
}
