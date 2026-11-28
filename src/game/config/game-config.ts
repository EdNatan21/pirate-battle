export interface MatchSettings {
  readonly sessionSeconds: number;
  readonly spawnIntervalSeconds: number;
}

interface ShipTuning {
  readonly maxHealth: number;
  readonly forwardUnitsPerSecond: number;
  readonly turnRadiansPerSecond: number;
}

export interface WeaponTuning {
  readonly cooldownSeconds: number;
  readonly projectileCount: number;
  readonly projectile: {
    readonly damage: number;
    readonly speedUnitsPerSecond: number;
    readonly rangeUnits: number;
    readonly lifetimeSeconds: number;
  };
}

interface GameConfig {
  readonly arena: {
    readonly width: number;
    readonly height: number;
    readonly playerStart: {
      readonly x: number;
      readonly y: number;
      readonly heading: number;
    };
  };
  readonly settings: {
    readonly defaults: MatchSettings;
    readonly minimum: MatchSettings;
    readonly maximum: MatchSettings;
  };
  readonly spawn: {
    readonly weights: Readonly<Record<'chaser' | 'shooter', number>>;
    readonly minPlayerDistanceUnits: number;
    readonly minEnemyDistanceUnits: number;
  };
  readonly collision: {
    readonly hullRadius: number;
    readonly hullEndRadius: number;
    readonly hullEndOffset: number;
    readonly projectileRadius: number;
  };
  readonly player: ShipTuning & {
    readonly reverseUnitsPerSecond: number;
    readonly weapons: Readonly<Record<'front' | 'left' | 'right', WeaponTuning>>;
  };
  readonly chaser: ShipTuning & { readonly contactDamage: number };
  readonly shooter: ShipTuning & {
    readonly attackRangeUnits: number;
    readonly preferredRangeUnits: number;
    readonly weapon: WeaponTuning;
  };
}

const playerForwardSpeed = 135;

const broadside = {
  cooldownSeconds: 1.25,
  projectileCount: 3,
  projectile: { damage: 15, speedUnitsPerSecond: 380, rangeUnits: 420, lifetimeSeconds: 1.2 },
} as const satisfies WeaponTuning;

// World distances use logical arena units. Timing values use active simulation seconds.
export const gameConfig = {
  arena: { width: 960, height: 540, playerStart: { x: 480, y: 360, heading: 0 } },
  settings: {
    defaults: { sessionSeconds: 120, spawnIntervalSeconds: 3 },
    minimum: { sessionSeconds: 60, spawnIntervalSeconds: 2 },
    maximum: { sessionSeconds: 180, spawnIntervalSeconds: 10 },
  },
  spawn: {
    weights: { chaser: 1, shooter: 1 },
    minPlayerDistanceUnits: 170,
    minEnemyDistanceUnits: 94,
  },
  collision: { hullRadius: 23, hullEndRadius: 19, hullEndOffset: 25, projectileRadius: 4 },
  player: {
    maxHealth: 100,
    forwardUnitsPerSecond: playerForwardSpeed,
    reverseUnitsPerSecond: playerForwardSpeed * 0.5,
    turnRadiansPerSecond: 2.6,
    weapons: {
      front: {
        cooldownSeconds: 0.65,
        projectileCount: 1,
        projectile: { damage: 30, speedUnitsPerSecond: 440, rangeUnits: 620, lifetimeSeconds: 1.5 },
      },
      left: broadside,
      right: broadside,
    },
  },
  chaser: { maxHealth: 45, forwardUnitsPerSecond: 105, turnRadiansPerSecond: 2.2, contactDamage: 25 },
  shooter: {
    maxHealth: 65,
    forwardUnitsPerSecond: 85,
    turnRadiansPerSecond: 1.85,
    attackRangeUnits: 290,
    preferredRangeUnits: 195,
    weapon: {
      cooldownSeconds: 1.8,
      projectileCount: 1,
      projectile: { damage: 10, speedUnitsPerSecond: 300, rangeUnits: 430, lifetimeSeconds: 1.5 },
    },
  },
} as const satisfies GameConfig;

export function isSettingInRange(key: keyof MatchSettings, value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value)
    && value >= gameConfig.settings.minimum[key] && value <= gameConfig.settings.maximum[key];
}

export function isMatchSettings(value: unknown): value is MatchSettings {
  return typeof value === 'object' && value !== null
    && 'sessionSeconds' in value && isSettingInRange('sessionSeconds', value.sessionSeconds)
    && 'spawnIntervalSeconds' in value && isSettingInRange('spawnIntervalSeconds', value.spawnIntervalSeconds);
}
