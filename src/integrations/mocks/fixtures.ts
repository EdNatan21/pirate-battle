import type { MatchSettings } from '../../game/config/game-config';
import { comparableSettings, rulesVersion } from '../api/contracts';
import type { RecordedMatch } from '../api/contracts';

const captains = [
  'Captain Flint', 'Red Sparrow', 'Storm Rider', 'Sea Wolf', 'Anne Bonny', 'Iron Marlow',
  'Black Tide', 'Silver Wake', 'Captain Vane', 'Isla Reed', 'Jack Rackham', 'Mary Read', 'Morgan Reed',
] as const;

export function rankingFixtures(settings: MatchSettings, count: number): RecordedMatch[] {
  return captains.slice(0, count).map((playerName, index) => ({
    matchId: `fixture-${comparableSettings(settings)}-${index}`,
    playerId: `captain-${index}`,
    playerName,
    completedAt: new Date(Date.UTC(2026, 0, 11 + index)).toISOString(),
    score: Math.max(0, 9 - Math.floor(index / 2)),
    durationSeconds: settings.sessionSeconds,
    reason: 'time',
    settings,
    rulesVersion,
  }));
}
