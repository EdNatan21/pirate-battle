import { newestFirst } from '../api/contracts';
import type { RecordedMatch } from '../api/contracts';
import type { MatchResult } from '../../game/simulation/battle';

let opening: Promise<IDBDatabase> | undefined;

function database() {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('pirate-battle-records', 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore('outbox', { keyPath: 'matchId' });
      open.result.createObjectStore('confirmed', { keyPath: 'matchId' });
      open.result.createObjectStore('local');
    };
    open.onsuccess = () => {
      open.result.onversionchange = () => {
        open.result.close();
        opening = undefined;
      };
      resolve(open.result);
    };
    open.onerror = () => reject(open.error);
  }).catch((error: unknown) => {
    opening = undefined;
    throw error;
  });
  return opening;
}

function result<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact<T>(
  names: string[],
  mode: IDBTransactionMode,
  operation: (transaction: IDBTransaction) => Promise<T>,
) {
  const db = await database();
  const transaction = db.transaction(names, mode);
  const completed = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Storage transaction aborted.'));
  });
  const [value] = await Promise.all([operation(transaction), completed]);
  return value;
}

export interface LocalRecords {
  readonly latest: MatchResult | undefined;
  readonly pending: readonly MatchResult[];
}

export function readLocalRecords() {
  return transact<LocalRecords>(['local', 'outbox'], 'readonly', async (tx) => {
    const [latest, pending] = await Promise.all([
      result<MatchResult | undefined>(tx.objectStore('local').get('latest')),
      result<MatchResult[]>(tx.objectStore('outbox').getAll()),
    ]);
    return { latest, pending: pending.sort(newestFirst) };
  });
}

export function queueMatch(match: MatchResult) {
  return transact(['local', 'outbox'], 'readwrite', async (tx) => {
    const local = tx.objectStore('local');
    const latest = await result<MatchResult | undefined>(local.get('latest'));
    if (!latest || newestFirst(match, latest) < 0) local.put(match, 'latest');
    tx.objectStore('outbox').put(match);
  });
}

export function acknowledgeMatch(matchId: string) {
  return transact(['outbox'], 'readwrite', async (tx) => {
    await result(tx.objectStore('outbox').delete(matchId));
  });
}

export function readConfirmedMatches() {
  return transact(['confirmed'], 'readonly', (tx) =>
    result<RecordedMatch[]>(tx.objectStore('confirmed').getAll()));
}

export function confirmMatch(match: RecordedMatch, isCurrent: () => boolean) {
  return transact(['confirmed'], 'readwrite', async (tx) => {
    if (!isCurrent()) return null;
    const store = tx.objectStore('confirmed');
    const existing = await result<RecordedMatch | undefined>(store.get(match.matchId));
    if (!isCurrent()) return null;
    if (existing) return { match: existing, created: false };
    await result(store.add(match));
    return { match, created: true };
  });
}

export function resetConfirmedMatches() {
  return transact(['confirmed', 'local', 'outbox'], 'readwrite', async (tx) => {
    const latest = await result<MatchResult | undefined>(tx.objectStore('local').get('latest'));
    tx.objectStore('confirmed').clear();
    if (latest) tx.objectStore('outbox').put(latest);
  });
}
