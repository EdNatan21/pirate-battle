import { useCallback, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MatchResult } from '../../game/simulation/battle';
import { explainApiError, recordsKey, registerMatch } from '../../integrations/api/match-api';
import { acknowledgeMatch, queueMatch, readLocalRecords } from '../../integrations/storage/records-db';
import type { LocalRecords } from '../../integrations/storage/records-db';

export const localRecordsKey = ['local-match-records'] as const;

export type RegistrationState =
  | { phase: 'sending' | 'pending' | 'registered' | 'local' }
  | { phase: 'error'; message: string };

class RegistrationStorageError extends Error {}

export function useRegistration() {
  const client = useQueryClient();
  const local = useQuery({ queryKey: localRecordsKey, queryFn: readLocalRecords, retry: false, networkMode: 'always' });
  const inFlight = useRef(new Set<string>());
  const [states, setStates] = useState<Record<string, RegistrationState>>({});
  const { mutateAsync } = useMutation({
    networkMode: 'always',
    mutationFn: async (match: MatchResult) => {
      try {
        await queueMatch(match);
      } catch (cause) {
        throw new RegistrationStorageError('This browser could not save the pending match.', { cause });
      }
      await client.invalidateQueries({ queryKey: localRecordsKey });
      await registerMatch(match);
      try {
        await acknowledgeMatch(match.matchId);
      } catch (cause) {
        throw new RegistrationStorageError('The match was registered, but this browser could not clear the pending entry.', { cause });
      }
    },
  });

  const submit = useCallback((match: MatchResult) => {
    const id = match.matchId;
    if (inFlight.current.has(id)) return;
    inFlight.current.add(id);
    setStates((previous) => ({ ...previous, [id]: { phase: 'sending' } }));
    void mutateAsync(match).then(() => {
      client.setQueryData<LocalRecords>(localRecordsKey, (previous) => previous && ({
        ...previous,
        pending: previous.pending.filter((entry) => entry.matchId !== id),
      }));
      setStates((previous) => ({ ...previous, [id]: { phase: 'registered' } }));
      void client.cancelQueries({ queryKey: recordsKey }).then(() => client.invalidateQueries({ queryKey: recordsKey }));
    }, (error: unknown) => {
      const message = error instanceof RegistrationStorageError
        ? error.message : explainApiError(error);
      setStates((previous) => ({ ...previous, [id]: { phase: 'error', message } }));
    }).finally(() => {
      inFlight.current.delete(id);
      void client.invalidateQueries({ queryKey: localRecordsKey });
    });
  }, [client, mutateAsync]);

  const pending = local.data?.pending ?? [];
  function statusFor(match: MatchResult): RegistrationState {
    const state = states[match.matchId];
    if (state?.phase === 'sending' || state?.phase === 'error') return state;
    if (pending.some((entry) => entry.matchId === match.matchId)) return { phase: 'pending' };
    if (state) return state;
    if (local.data?.latest?.matchId === match.matchId) return { phase: 'registered' };
    return { phase: 'local' };
  }

  return { latest: local.data?.latest, pending, submit, statusFor };
}
