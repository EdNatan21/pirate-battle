import axios from 'axios';
import type { MatchSettings } from '../../game/config/game-config';
import type { MatchResult } from '../../game/simulation/battle';
import { apiRoot } from './contracts';
import type { RecordedMatch, RecordsPage } from './contracts';

const client = axios.create({ baseURL: apiRoot, timeout: 1_700 });
export const recordsKey = ['match-api'] as const;

async function ready() {
  const { startMockApi } = await import('../mocks/browser');
  await startMockApi();
}

export async function fetchRanking(settings: MatchSettings, page: number, signal: AbortSignal) {
  await ready();
  const response = await client.get<RecordsPage>('/ranking', { params: { ...settings, page }, signal });
  return response.data;
}

export async function fetchHistory(playerId: string, page: number, signal: AbortSignal) {
  await ready();
  const response = await client.get<RecordsPage>('/matches', { params: { playerId, page }, signal });
  return response.data;
}

export async function registerMatch(match: MatchResult) {
  await ready();
  const response = await client.post<RecordedMatch>('/matches', match, {
    headers: { 'Idempotency-Key': match.matchId },
  });
  return response.data;
}

export function explainApiError(error: unknown) {
  if (!axios.isAxiosError(error)) return 'The record service is unavailable.';
  if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') return 'The request timed out.';
  if (!error.response) return 'The connection failed.';
  const message: unknown = error.response.data?.message;
  return typeof message === 'string' ? message : `Request failed (HTTP ${error.response.status}).`;
}

export function retryRead(failures: number, error: unknown) {
  return failures < 1 && axios.isAxiosError(error) && (error.response?.status ?? 500) >= 500
    && error.code !== 'ECONNABORTED' && error.code !== 'ETIMEDOUT';
}
