import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

let starting: Promise<ServiceWorkerRegistration | undefined> | undefined;
let activating: Promise<void> | undefined;

function activateClient(worker: ServiceWorker) {
  const listeners = new AbortController();
  let timeout: number | undefined;
  return new Promise<void>((resolve, reject) => {
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.source === worker && event.data?.type === 'MOCKING_ENABLED') resolve();
    }, { signal: listeners.signal });
    timeout = window.setTimeout(() => reject(new Error('The mock worker did not activate this page.')), 2_000);
    worker.postMessage('MOCK_ACTIVATE');
  }).finally(() => {
    window.clearTimeout(timeout);
    listeners.abort();
  });
}

export async function startMockApi() {
  const registration = await (starting ??= setupWorker(...handlers).start({
    onUnhandledRequest: 'bypass',
    quiet: true,
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  }).catch((error: unknown) => {
    starting = undefined;
    throw error;
  }));
  // MSW can fall back to in-page interception when Service Workers are unavailable.
  if (!registration) return;

  const worker = navigator.serviceWorker.controller;
  if (!worker || worker !== registration.active) {
    throw new Error('The mock worker is not controlling this page.');
  }

  // MSW 2.15 keeps activated client IDs in the worker process, which can restart
  // without changing the controller. Renew the handshake before API traffic.
  await (activating ??= activateClient(worker).finally(() => {
    activating = undefined;
  }));
}
