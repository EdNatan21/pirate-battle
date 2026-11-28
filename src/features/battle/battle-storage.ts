import { gameConfig, isMatchSettings } from '../../game/config/game-config';
import type { MatchSettings } from '../../game/config/game-config';
import type { MatchResult } from '../../game/simulation/battle';
import { isMatchResult } from '../../integrations/api/contracts';

const settingsKey = 'pirate-battle.settings.v1';
const lastResultKey = 'pirate-battle.last-result.v1';
const playerKey = 'pirate-battle.player-id.v1';
const muteKey = 'pirate-battle.audio-muted.v1';

function readStorage(key: string): unknown {
  try {
    const value = window.localStorage.getItem(key);
    return value === null ? null : JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readSettings(): MatchSettings {
  const value = readStorage(settingsKey);
  return isMatchSettings(value) ? value : gameConfig.settings.defaults;
}

export function saveSettings(settings: MatchSettings) {
  return writeStorage(settingsKey, settings);
}

export function readMute() {
  return readStorage(muteKey) === true;
}

export function saveMute(muted: boolean) {
  return writeStorage(muteKey, muted);
}

export function playerId() {
  const saved = readStorage(playerKey);
  if (typeof saved === 'string' && saved.length > 0) {
    return saved;
  }

  const id = window.crypto.randomUUID?.() ?? `player-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  writeStorage(playerKey, id);
  return id;
}

export function readLastResult(): MatchResult | null {
  const value = readStorage(lastResultKey);
  return isMatchResult(value) ? value : null;
}

export function saveLastResult(result: MatchResult) {
  return writeStorage(lastResultKey, result);
}
