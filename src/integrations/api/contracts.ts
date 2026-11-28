import { isMatchSettings } from '../../game/config/game-config';
import type { MatchSettings } from '../../game/config/game-config';
import type { MatchResult } from '../../game/simulation/battle';

export const apiRoot = `${import.meta.env.BASE_URL}api`;
export const rulesVersion = 'naval-v2';
export const pageSize = 5;

export interface RecordedMatch extends MatchResult {
  readonly rulesVersion: string;
  readonly playerName: string;
}

export interface RecordsPage {
  readonly matches: readonly RecordedMatch[];
  readonly page: number;
  readonly total: number;
  readonly pageSize: number;
}

export function comparableSettings(settings: MatchSettings, version = rulesVersion) {
  return `${version}:${settings.sessionSeconds}:${settings.spawnIntervalSeconds}`;
}

export function isMatchResult(value: unknown): value is MatchResult {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.matchId === 'string' && entry.matchId.length > 0
    && typeof entry.playerId === 'string' && entry.playerId.length > 0
    && typeof entry.completedAt === 'string' && Number.isFinite(Date.parse(entry.completedAt))
    && typeof entry.score === 'number' && Number.isSafeInteger(entry.score) && entry.score >= 0
    && typeof entry.durationSeconds === 'number' && Number.isFinite(entry.durationSeconds) && entry.durationSeconds >= 0
    && (entry.reason === 'time' || entry.reason === 'defeat')
    && isMatchSettings(entry.settings)
    && entry.durationSeconds <= entry.settings.sessionSeconds;
}

export function newestFirst(a: MatchResult, b: MatchResult) {
  return b.completedAt.localeCompare(a.completedAt) || a.matchId.localeCompare(b.matchId);
}
