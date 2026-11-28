import { delay, http, HttpResponse } from 'msw';
import { isMatchSettings } from '../../game/config/game-config';
import { apiRoot, comparableSettings, isMatchResult, newestFirst, pageSize, rulesVersion } from '../api/contracts';
import type { RecordedMatch, RecordsPage } from '../api/contracts';
import { confirmMatch, readConfirmedMatches } from '../storage/records-db';
import { rankingFixtures } from './fixtures';
import { mockGeneration, mockScenario } from './scenarios';
import type { NetworkScenario } from './scenarios';

type ApiOperation = 'ranking' | 'history' | 'register';

function problem(status: number, message: string) {
  return HttpResponse.json({ message }, { status });
}

async function simulate(scenario: NetworkScenario, operation: ApiOperation, page = 1) {
  if (scenario === 'network') return HttpResponse.error();
  if (scenario === 'http-400') return problem(400, 'The mock service rejected this request.');
  if (scenario === 'http-500') return problem(500, 'The mock service returned HTTP 500.');
  if ((scenario === 'ranking-error' && operation === 'ranking')
    || (scenario === 'history-error' && operation === 'history')) {
    return problem(503, 'The mock service is temporarily unavailable.');
  }
  if (scenario === 'write-unavailable' && operation === 'register') {
    return problem(503, 'Match registration is temporarily unavailable.');
  }
  if (scenario === 'timeout') await delay(2_500);
  if (scenario === 'slow') await delay(650);
  if (scenario === 'variable') await delay([210, 55, 410][(page - 1) % 3]);
  if (scenario === 'out-of-order') await delay(page % 2 === 1 ? 720 : 80);
}

function requestedPage(url: URL) {
  const page = Number(url.searchParams.get('page') ?? 1);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

function paginate(matches: RecordedMatch[], requested: number): RecordsPage {
  const page = Math.min(requested, Math.max(1, Math.ceil(matches.length / pageSize)));
  return {
    matches: matches.slice((page - 1) * pageSize, page * pageSize),
    page,
    total: matches.length,
    pageSize,
  };
}

export const handlers = [
  http.get(`${apiRoot}/ranking`, async ({ request }) => {
    const url = new URL(request.url);
    const settings = {
      sessionSeconds: Number(url.searchParams.get('sessionSeconds')),
      spawnIntervalSeconds: Number(url.searchParams.get('spawnIntervalSeconds')),
    };
    if (!isMatchSettings(settings)) {
      return problem(400, 'Choose a valid battle configuration.');
    }

    const page = requestedPage(url);
    const scenario = mockScenario();
    const generation = mockGeneration();
    // Capture the data before a simulated slow response so ordering can be verified.
    const stored = await readConfirmedMatches();
    const failure = await simulate(scenario, 'ranking', page);
    if (failure) return failure;
    if (generation !== mockGeneration()) return problem(409, 'Mock data was reset.');

    const key = comparableSettings(settings);
    const fixtures = rankingFixtures(settings, scenario === 'empty' ? 0 : scenario === 'pagination' || scenario === 'out-of-order' ? 13 : 8);
    const matches = [
      ...fixtures,
      ...stored.filter((match) => comparableSettings(match.settings, match.rulesVersion) === key),
    ];
    matches.sort((a, b) => b.score - a.score || a.completedAt.localeCompare(b.completedAt) || a.matchId.localeCompare(b.matchId));
    return HttpResponse.json(paginate(matches, page));
  }),
  http.get(`${apiRoot}/matches`, async ({ request }) => {
    const url = new URL(request.url);
    const playerId = url.searchParams.get('playerId');
    if (!playerId) return problem(400, 'A player ID is required.');

    const page = requestedPage(url);
    const scenario = mockScenario();
    const generation = mockGeneration();
    const stored = await readConfirmedMatches();
    const failure = await simulate(scenario, 'history', page);
    if (failure) return failure;
    if (generation !== mockGeneration()) return problem(409, 'Mock data was reset.');
    const matches = stored.filter((match) => match.playerId === playerId);
    return HttpResponse.json(paginate(matches.sort(newestFirst), page));
  }),
  http.post(`${apiRoot}/matches`, async ({ request }) => {
    const scenario = mockScenario();
    const generation = mockGeneration();
    const payload: unknown = await request.json().catch(() => null);
    if (!isMatchResult(payload) || request.headers.get('Idempotency-Key') !== payload.matchId) {
      return problem(400, 'A valid match and matching idempotency key are required.');
    }

    const failure = await simulate(scenario, 'register');
    if (failure) return failure;
    // Ordinary timeout never confirms a record. The post-write case below does.
    if (scenario === 'timeout') return problem(408, 'The registration timed out.');
    const isCurrent = () => generation === mockGeneration();
    const confirmed = await confirmMatch({ ...payload, rulesVersion, playerName: 'You' }, isCurrent);
    if (!confirmed) return problem(409, 'Mock data was reset.');
    if (scenario === 'timeout-after-write' && confirmed.created) await delay(2_500);
    if (!isCurrent()) return problem(409, 'Mock data was reset.');
    return HttpResponse.json(confirmed.match, { status: confirmed.created ? 201 : 200 });
  }),
];
