import { enemySpawnPoints } from '../config/arena-layout';
import { gameConfig } from '../config/game-config';
import type { MatchSettings, WeaponTuning } from '../config/game-config';
import { canTravel, distanceSquared, islandHit, isInsideArena, offset, shipHit, shipsTouch } from './geometry';
import type { Point } from './geometry';
import { initialBattleSnapshot } from './initial-battle';
import { followCourse, headingTo, moveShip, turnBy } from './steering';

const stepsPerSecond = 60;
export const BATTLE_STEP_SECONDS = 1 / stepsPerSecond;
const weapons = ['front', 'left', 'right'] as const;
const playerFireActions = { front: 'fireFront', left: 'fireLeft', right: 'fireRight' } as const;
const firingAngle = { front: 0, left: -Math.PI / 2, right: Math.PI / 2 };
const effectDuration = { shot: 0.18, impact: 0.25, explosion: 0.55 };

export type BattleAction = 'forward' | 'reverse' | 'turnLeft' | 'turnRight' | (typeof playerFireActions)[Weapon];
type BattlePhase = 'playing' | 'paused' | 'ended';
type EnemyKind = 'chaser' | 'shooter';
export type BattleSound = 'cannon' | 'broadside' | 'impact' | 'explosion';
type Weapon = (typeof weapons)[number];
type ProjectileOwner = 'player' | 'enemy';
type EffectKind = keyof typeof effectDuration;

export interface MatchResult {
  readonly matchId: string;
  readonly playerId: string;
  readonly completedAt: string;
  readonly score: number;
  readonly durationSeconds: number;
  readonly reason: 'time' | 'defeat';
  readonly settings: MatchSettings;
}

interface ShipState {
  x: number;
  y: number;
  heading: number;
  health: number;
  maxHealth: number;
  hitSeconds: number;
}

interface EnemyState extends ShipState {
  readonly id: number;
  readonly kind: EnemyKind;
}

interface Enemy extends EnemyState {
  readyTick: number;
  waypoint: Point | null;
}

interface ProjectileState {
  readonly id: number;
  x: number;
  y: number;
  readonly heading: number;
  readonly owner: ProjectileOwner;
}

interface Projectile extends ProjectileState {
  readonly tuning: WeaponTuning['projectile'];
  remainingRange: number;
  remainingLife: number;
}

interface EffectState extends Point {
  readonly id: number;
  readonly heading: number;
  readonly kind: EffectKind;
  readonly sound?: BattleSound;
  ageSeconds: number;
  readonly durationSeconds: number;
}

interface TimedState {
  phase: BattlePhase;
  score: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  result: MatchResult | null;
}

export interface BattleState extends Readonly<TimedState> {
  readonly player: Readonly<ShipState>;
  readonly enemies: readonly Readonly<EnemyState>[];
  readonly projectiles: readonly Readonly<ProjectileState>[];
  readonly effects: readonly Readonly<EffectState>[];
}

interface BattleOptions {
  readonly settings?: MatchSettings;
  readonly seed?: number;
  readonly matchId?: string;
  readonly playerId?: string;
  readonly now?: () => Date;
}

export interface Battle {
  readonly state: BattleState;
  readonly settings: MatchSettings;
  step(actions: ReadonlySet<BattleAction>): void;
  pause(): void;
  resume(): void;
}

let matchSequence = 0;

function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 2 ** 32;
  };
}

function boundedSetting(name: keyof MatchSettings, value: number | undefined): number {
  const { defaults, minimum, maximum } = gameConfig.settings;
  if (value === undefined || !Number.isFinite(value)) {
    return defaults[name];
  }
  return Math.max(minimum[name], Math.min(maximum[name], value));
}

export function createBattle(options: BattleOptions = {}): Battle {
  const settings: MatchSettings = Object.freeze({
    sessionSeconds: boundedSetting('sessionSeconds', options.settings?.sessionSeconds),
    spawnIntervalSeconds: boundedSetting('spawnIntervalSeconds', options.settings?.spawnIntervalSeconds),
  });
  const { player: playerTuning, shooter, chaser, spawn, collision } = gameConfig;
  const now = options.now ?? (() => new Date());
  const createdAt = now().getTime();
  const matchId = options.matchId ?? `match-${createdAt.toString(36)}-${++matchSequence}`;
  const playerId = options.playerId ?? 'local-player';
  const random = seededRandom(options.seed ?? createdAt);
  const cadence = Math.ceil(settings.spawnIntervalSeconds * stepsPerSecond);
  const readyTicks: Record<Weapon, number> = { front: 0, left: 0, right: 0 };
  const state: TimedState & {
    player: ShipState;
    enemies: Enemy[];
    projectiles: Projectile[];
    effects: EffectState[];
  } = {
    phase: 'playing',
    player: { ...initialBattleSnapshot.player, hitSeconds: 0 },
    enemies: [],
    projectiles: [],
    effects: [],
    score: 0,
    elapsedSeconds: 0,
    remainingSeconds: settings.sessionSeconds,
    result: null,
  };
  let tick = 0;
  let nextSpawnTick = cadence;
  let entityId = 0;
  let firstEnemy: EnemyKind | undefined;
  let spawnCount = 0;

  function emitEffect(kind: EffectKind, point: Point, heading: number, sound?: BattleSound) {
    state.effects.push({
      id: ++entityId, x: point.x, y: point.y, heading, kind, sound, ageSeconds: 0, durationSeconds: effectDuration[kind],
    });
  }

  function damage(target: ShipState, amount: number, heading: number) {
    target.health = Math.max(0, target.health - amount);
    target.hitSeconds = 0.25;
    if (target.health === 0) {
      emitEffect('explosion', target, heading, 'explosion');
    }
  }

  function shoot(ship: ShipState, owner: ProjectileOwner, side: Weapon, tuning: WeaponTuning) {
    const heading = ship.heading + firingAngle[side];
    const muzzle = offset(ship, heading, side === 'front' ? collision.hullEndOffset + collision.hullEndRadius : collision.hullRadius);
    for (let index = 0; index < tuning.projectileCount; index += 1) {
      const spread = (index - (tuning.projectileCount - 1) / 2) * 22;
      const point = offset(muzzle, heading + Math.PI / 2, spread);
      const projectile = tuning.projectile;
      state.projectiles.push({
        id: ++entityId, ...point, heading, owner, tuning: projectile,
        remainingRange: projectile.rangeUnits, remainingLife: projectile.lifetimeSeconds,
      });
      emitEffect('shot', point, heading, index === 0 ? (side === 'front' ? 'cannon' : 'broadside') : undefined);
    }
  }

  function updatePlayer(actions: ReadonlySet<BattleAction>) {
    const turn = Number(actions.has('turnRight')) - Number(actions.has('turnLeft'));
    const direction = Number(actions.has('forward')) - Number(actions.has('reverse'));
    const speed = direction < 0 ? playerTuning.reverseUnitsPerSecond : playerTuning.forwardUnitsPerSecond;
    const moved = moveShip(
      state.player,
      turn * playerTuning.turnRadiansPerSecond * BATTLE_STEP_SECONDS,
      direction * speed * BATTLE_STEP_SECONDS,
    );
    state.player.x = moved.x;
    state.player.y = moved.y;
    state.player.heading = moved.heading;

    for (const weapon of weapons) {
      if (actions.has(playerFireActions[weapon]) && tick >= readyTicks[weapon]) {
        const tuning = playerTuning.weapons[weapon];
        readyTicks[weapon] = tick + Math.ceil(tuning.cooldownSeconds * stepsPerSecond);
        shoot(state.player, 'player', weapon, tuning);
      }
    }
  }

  function advanceProjectiles() {
    const remaining: Projectile[] = [];
    for (const projectile of state.projectiles) {
      const { speedUnitsPerSecond, damage: hitDamage } = projectile.tuning;
      const travel = Math.min(
        speedUnitsPerSecond * BATTLE_STEP_SECONDS, projectile.remainingRange, speedUnitsPerSecond * projectile.remainingLife,
      );
      const end = offset(projectile, projectile.heading, travel);
      let nearest = islandHit(projectile, end, collision.projectileRadius);
      let target: ShipState | undefined;
      const eligible = projectile.owner === 'player' ? state.enemies : [state.player];
      for (const candidate of eligible) {
        if (candidate.health === 0) {
          continue;
        }
        const hit = shipHit(projectile, end, candidate);
        if (hit < nearest) {
          nearest = hit;
          target = candidate;
        }
      }

      if (Number.isFinite(nearest)) {
        emitEffect('impact', offset(projectile, projectile.heading, travel * nearest), projectile.heading, 'impact');
        if (target) {
          damage(target, hitDamage, projectile.heading);
          if (target.health === 0 && projectile.owner === 'player') {
            state.score += 1;
          }
        }
        if (state.player.health === 0) {
          state.projectiles = remaining;
          return;
        }
      } else if (isInsideArena(end) && travel < projectile.remainingRange && travel < speedUnitsPerSecond * projectile.remainingLife) {
        projectile.x = end.x;
        projectile.y = end.y;
        projectile.remainingRange -= travel;
        projectile.remainingLife -= BATTLE_STEP_SECONDS;
        remaining.push(projectile);
      }
    }
    state.projectiles = remaining;
  }

  function updateEnemies() {
    for (const enemy of state.enemies) {
      if (enemy.health === 0) {
        continue;
      }
      const tuning = enemy.kind === 'chaser' ? chaser : shooter;
      enemy.waypoint = followCourse(enemy, state.player, enemy.waypoint);
      const targetAngle = headingTo(enemy, enemy.waypoint ?? state.player);
      const turn = turnBy(enemy.heading, targetAngle, tuning.turnRadiansPerSecond * BATTLE_STEP_SECONDS);
      const facingCourse = Math.abs(turnBy(enemy.heading, targetAngle, Math.PI)) < Math.PI / 2;
      const canApproach = enemy.kind === 'chaser' || enemy.waypoint !== null
        || distanceSquared(enemy, state.player) > shooter.preferredRangeUnits ** 2;
      const distance = facingCourse && canApproach ? tuning.forwardUnitsPerSecond * BATTLE_STEP_SECONDS : 0;
      const moved = moveShip(enemy, turn, distance);
      enemy.x = moved.x;
      enemy.y = moved.y;
      enemy.heading = moved.heading;

      if (enemy.kind === 'chaser' && shipsTouch(enemy, state.player)) {
        enemy.health = 0;
        emitEffect('explosion', enemy, enemy.heading, 'explosion');
        damage(state.player, chaser.contactDamage, enemy.heading);
        if (state.player.health === 0) {
          return;
        }
      } else if (
        enemy.kind === 'shooter' && tick >= enemy.readyTick
        && distanceSquared(enemy, state.player) <= shooter.attackRangeUnits ** 2
        && islandHit(enemy, state.player, collision.projectileRadius) === Infinity
        && Math.abs(turnBy(enemy.heading, headingTo(enemy, state.player), Math.PI)) < 0.09
      ) {
        enemy.readyTick = tick + Math.ceil(shooter.weapon.cooldownSeconds * stepsPerSecond);
        shoot(enemy, 'enemy', 'front', shooter.weapon);
      }
    }
  }

  function spawnEnemy() {
    const start = Math.floor(random() * enemySpawnPoints.length);
    for (let index = 0; index < enemySpawnPoints.length; index += 1) {
      const point = enemySpawnPoints[(start + index) % enemySpawnPoints.length];
      const pose = { ...point, heading: headingTo(point, state.player) };
      if (
        distanceSquared(point, state.player) < spawn.minPlayerDistanceUnits ** 2
        || state.enemies.some((enemy) => distanceSquared(point, enemy) < spawn.minEnemyDistanceUnits ** 2)
        || !canTravel(pose, pose)
      ) {
        continue;
      }

      const { chaser: chaserWeight, shooter: shooterWeight } = spawn.weights;
      let kind: EnemyKind = random() * (chaserWeight + shooterWeight) < chaserWeight ? 'chaser' : 'shooter';
      if (spawnCount === 1) {
        // Ensure each standard battle exposes both behaviors before weighted spawns continue.
        kind = firstEnemy === 'chaser' ? 'shooter' : 'chaser';
      }
      firstEnemy ??= kind;
      spawnCount += 1;
      const { maxHealth } = gameConfig[kind];
      state.enemies.push({
        ...pose, id: ++entityId, kind, health: maxHealth, maxHealth, hitSeconds: 0, readyTick: tick, waypoint: null,
      });
      return;
    }
  }

  function finish(reason: MatchResult['reason']) {
    state.phase = 'ended';
    state.result = Object.freeze({
      matchId, playerId, completedAt: now().toISOString(), score: state.score,
      durationSeconds: state.elapsedSeconds, reason, settings,
    });
  }

  function step(actions: ReadonlySet<BattleAction>) {
    if (state.phase !== 'playing') {
      return;
    }
    tick += 1;
    state.elapsedSeconds = Math.min(settings.sessionSeconds, tick / stepsPerSecond);
    state.remainingSeconds = Math.max(0, settings.sessionSeconds - state.elapsedSeconds);

    for (const ship of [state.player, ...state.enemies]) {
      ship.hitSeconds = Math.max(0, ship.hitSeconds - BATTLE_STEP_SECONDS);
    }
    for (const effect of state.effects) {
      effect.ageSeconds += BATTLE_STEP_SECONDS;
    }
    state.effects = state.effects.filter((effect) => effect.ageSeconds < effect.durationSeconds);

    // The active step resolves player motion, projectiles, and surviving enemies in order.
    updatePlayer(actions);
    advanceProjectiles();
    if (state.player.health > 0) {
      updateEnemies();
    }
    state.enemies = state.enemies.filter((enemy) => enemy.health > 0);

    if (state.player.health === 0) {
      finish('defeat');
    } else if (state.remainingSeconds === 0) {
      finish('time');
    } else if (tick >= nextSpawnTick) {
      nextSpawnTick += cadence;
      spawnEnemy();
    }
  }

  return {
    state,
    settings,
    step,
    pause() {
      if (state.phase === 'playing') {
        state.phase = 'paused';
      }
    },
    resume() {
      if (state.phase === 'paused') {
        state.phase = 'playing';
      }
    },
  };
}
