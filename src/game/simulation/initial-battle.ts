import { gameConfig } from '../config/game-config';

// Heading is measured clockwise from the upward-facing bow, in radians.
export const initialBattleSnapshot = {
  player: {
    ...gameConfig.arena.playerStart,
    health: gameConfig.player.maxHealth,
    maxHealth: gameConfig.player.maxHealth,
  },
} as const;
