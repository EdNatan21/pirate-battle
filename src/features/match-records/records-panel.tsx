import { useId, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MatchSettings } from '../../game/config/game-config';
import type { MatchResult } from '../../game/simulation/battle';
import { formatMatchTime } from '../format-match-time';
import { comparableSettings } from '../../integrations/api/contracts';
import { explainApiError, fetchHistory, fetchRanking, recordsKey, retryRead } from '../../integrations/api/match-api';
import { changeMockScenario, mockScenario, resetMockScenario, scenarios } from '../../integrations/mocks/scenarios';
import type { NetworkScenario } from '../../integrations/mocks/scenarios';
import { resetConfirmedMatches } from '../../integrations/storage/records-db';
import { localRecordsKey } from './use-registration';
import type { RegistrationState } from './use-registration';
import './records.css';

type RecordsTab = 'ranking' | 'history';
const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

interface PanelProps {
  tab: RecordsTab;
  settings: MatchSettings;
  playerId: string;
  pending: readonly MatchResult[];
  retry: (result: MatchResult) => void;
  statusFor: (result: MatchResult) => RegistrationState;
}

export function RecordsPanel({ tab, settings, playerId, pending, retry, statusFor }: PanelProps) {
  const client = useQueryClient();
  const scenarioId = useId();
  const [scenario, setScenario] = useState(mockScenario);
  const [revision, setRevision] = useState(0);
  const [page, setPage] = useState(1);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState(false);
  const ranking = tab === 'ranking';
  const heading = ranking ? 'Ranking' : 'Match History';
  const query = useQuery({
    queryKey: [...recordsKey, tab, ranking ? comparableSettings(settings) : playerId, page, scenario, revision],
    queryFn: ({ signal }) => ranking ? fetchRanking(settings, page, signal) : fetchHistory(playerId, page, signal),
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
    retry: retryRead,
    retryDelay: 200,
    networkMode: 'always',
  });

  function selectScenario(next: NetworkScenario) {
    void client.cancelQueries({ queryKey: recordsKey });
    changeMockScenario(next);
    setPage(1);
    setScenario(next);
    setRevision((previous) => previous + 1);
    setResetError(false);
  }

  async function resetMock() {
    setResetting(true);
    setResetError(false);
    try {
      await client.cancelQueries({ queryKey: recordsKey });
      resetMockScenario();
      await resetConfirmedMatches();
      await client.invalidateQueries({ queryKey: localRecordsKey });
      client.removeQueries({ queryKey: recordsKey, type: 'inactive' });
      selectScenario('success');
    } catch {
      setResetError(true);
    } finally {
      setResetting(false);
    }
  }

  const records = query.data;
  const returnedPage = records?.page ?? page;
  const navigationPage = query.isPlaceholderData ? page : returnedPage;
  const pages = records ? Math.max(1, Math.ceil(records.total / records.pageSize)) : 1;
  const locked = query.isFetching && query.isPlaceholderData;
  return (
    <section className="records-panel">
      <div className="records-heading">
        <div>
          <h2>{heading}</h2>
          {ranking && <p>{settings.sessionSeconds}s battles · {settings.spawnIntervalSeconds}s spawn interval</p>}
        </div>
        <div className="records-network">
          <label htmlFor={scenarioId}>Network scenario</label>
          <select
            id={scenarioId}
            value={scenario}
            disabled={resetting}
            onChange={(event) => selectScenario(event.target.value as NetworkScenario)}
          >
            {scenarios.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <button className="battle-button" type="button" disabled={resetting} onClick={() => void resetMock()}>
            {resetting ? 'Resetting…' : 'Reset mock data'}
          </button>
        </div>
      </div>
      {resetError && <p role="alert">Mock data could not be reset. Try again.</p>}
      {!ranking && pending.length > 0 && (
        <section className="records-pending" aria-label="Pending registrations">
          <h3>Pending registrations</h3>
          <ul>
            {pending.map((match) => {
              const state = statusFor(match);
              return (
                <li key={match.matchId}>
                  <span>{dateFormat.format(new Date(match.completedAt))} · {match.score} points</span>
                  <button className="battle-button" type="button" disabled={state.phase === 'sending'} onClick={() => retry(match)}>
                    {state.phase === 'sending' ? 'Registering…' : 'Retry registration'}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {query.isPending && <p className="records-message" role="status">Loading {heading.toLowerCase()}…</p>}
      {query.isFetching && !query.isPending && <p role="status">Updating {heading.toLowerCase()}…</p>}
      {query.isError && (
        <div className="records-message" role="alert">
          <p>{explainApiError(query.error)}</p>
          <button className="battle-button" type="button" onClick={() => void query.refetch()}>Retry</button>
        </div>
      )}
      {records && records.matches.length === 0 && (
        <p className="records-message">{ranking ? 'No scores for these settings yet.' : 'No completed matches yet.'}</p>
      )}
      {records && records.matches.length > 0 && (
        <div className="records-table-wrap" role="region" aria-label={`${heading} table`} tabIndex={0}>
          <table aria-busy={locked}>
            <caption className="battle-sr-only">{heading} results</caption>
            <thead>
              <tr>
                {ranking && <><th scope="col">Rank</th><th scope="col">Captain</th></>}
                <th scope="col">Date</th>
                <th scope="col">Score</th>
                {!ranking && <><th scope="col">Time played</th><th scope="col">Result</th></>}
              </tr>
            </thead>
            <tbody>
              {records.matches.map((match, index) => (
                <tr key={match.matchId} data-player={match.playerId === playerId ? 'current' : undefined} data-match-id={match.matchId}>
                  {ranking && <><td>{(records.page - 1) * records.pageSize + index + 1}</td><th scope="row">{match.playerName}</th></>}
                  <td><time dateTime={match.completedAt}>{dateFormat.format(new Date(match.completedAt))}</time></td>
                  <td>{match.score}</td>
                  {!ranking && <><td>{formatMatchTime(match.durationSeconds)}</td><td>{match.reason === 'time' ? 'Time expired' : 'Ship sunk'}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <nav className="records-pagination" aria-label={`${heading} pages`}>
          <button type="button" className="battle-button" disabled={navigationPage <= 1} onClick={() => setPage(Math.max(1, navigationPage - 1))}>Previous</button>
          <span aria-live="polite">Page {navigationPage} of {pages}</span>
          <button type="button" className="battle-button" disabled={navigationPage >= pages} onClick={() => setPage(Math.min(pages, navigationPage + 1))}>Next</button>
        </nav>
      )}
    </section>
  );
}
