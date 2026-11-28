import type { MatchSettings } from '../config/game-config';
import { gameConfig } from '../config/game-config';
import { bindBattleInput } from '../input/battle-input';
import { BATTLE_STEP_SECONDS, createBattle } from '../simulation/battle';
import type { Battle, BattleAction, BattleSound, BattleState, MatchResult } from '../simulation/battle';
import type { ArenaProfileProbe } from './profile-probe';

export interface BattleHudSnapshot {
  phase: 'preview' | BattleState['phase'];
  score: number;
  health: number;
  maxHealth: number;
  remainingSeconds: number;
  result: MatchResult | null;
}

export interface ArenaController {
  start(settings?: MatchSettings, playerId?: string): void;
  pause(): void;
  resume(): void;
  leave(): void;
  setPointerAction(action: BattleAction, pointerId: number, pressed: boolean): void;
}

interface BattleTestControls {
  snapshot(): BattleState | null;
  advance(ticks: number): void;
}

declare global {
  interface Window {
    __pirateBattleTest?: BattleTestControls;
  }
}

export function createBattleRuntime(
  draw: (state: BattleState | null) => void,
  render: () => void,
  setTickerRunning: (running: boolean) => void,
  publish: (snapshot: BattleHudSnapshot) => void,
  playSound: (sound: BattleSound) => void,
  profile?: ArenaProfileProbe,
) {
  let battle: Battle | null = null;
  let input: ReturnType<typeof bindBattleInput> | undefined;
  let previousHud: BattleHudSnapshot | undefined;
  let pendingSeconds = 0;
  let lastSoundId = 0;
  let profileTick = 0;

  const testParameters = import.meta.env.DEV ? new URLSearchParams(window.location.search) : null;
  const manualClock = testParameters?.get('test') === '1';
  const requestedSeed = testParameters?.get('seed');
  const testSeed = manualClock && requestedSeed !== null && requestedSeed !== undefined
    ? Number(requestedSeed) : undefined;

  function present() {
    const state = battle?.state;
    draw(state ?? null);

    const phase = state?.phase ?? 'preview';
    const health = state?.player.health ?? gameConfig.player.maxHealth;
    const maxHealth = state?.player.maxHealth ?? gameConfig.player.maxHealth;
    const score = state?.score ?? 0;
    const remainingSeconds = Math.ceil((state?.remainingSeconds ?? gameConfig.settings.defaults.sessionSeconds) - 1e-9);
    const result = state?.result ?? null;
    if (
      previousHud?.phase === phase && previousHud.health === health && previousHud.maxHealth === maxHealth
      && previousHud.score === score && previousHud.remainingSeconds === remainingSeconds && previousHud.result === result
    ) {
      return;
    }

    previousHud = { phase, health, maxHealth, score, remainingSeconds, result };
    publish(previousHud);
  }

  function stopActivePlay() {
    setTickerRunning(false);
    input?.dispose();
    input = undefined;
    pendingSeconds = 0;
  }

  function startActivePlay() {
    input = bindBattleInput(pause);
    if (!manualClock) setTickerRunning(true);
  }

  function pause() {
    if (battle?.state.phase !== 'playing') return;
    battle.pause();
    stopActivePlay();
    present();
    render();
  }

  function resume() {
    if (battle?.state.phase !== 'paused' || document.hidden) return;
    battle.resume();
    startActivePlay();
    present();
    render();
  }

  const controller: ArenaController = {
    start(settings, playerId) {
      stopActivePlay();
      lastSoundId = 0;
      profileTick = 0;
      draw(null);
      const matchId = typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : crypto.getRandomValues(new Uint32Array(4)).join('-');
      const seed = profile?.seed ?? (Number.isFinite(testSeed) ? testSeed : crypto.getRandomValues(new Uint32Array(1))[0]);
      battle = createBattle({ settings, seed, matchId, playerId });
      if (document.hidden) battle.pause();
      else startActivePlay();
      present();
      render();
    },
    pause,
    resume,
    leave() {
      stopActivePlay();
      battle = null;
      present();
      render();
    },
    setPointerAction(action, pointerId, pressed) {
      input?.setPointerAction(action, pointerId, pressed);
    },
  };

  function advance(ticks: number) {
    const current = battle;
    const actions = input?.actions;
    if (!current || !actions || current.state.phase !== 'playing') return;

    for (let index = 0; index < ticks && current.state.phase === 'playing'; index += 1) {
      if (profile) profile.beforeStep?.(profileTick++);
      current.step(actions);
    }
    for (const effect of current.state.effects) {
      if (effect.sound && effect.id > lastSoundId) {
        lastSoundId = effect.id;
        playSound(effect.sound);
      }
    }
    if (current.state.phase !== 'playing') stopActivePlay();
    present();
  }

  const testControls = manualClock ? {
    snapshot: () => battle ? structuredClone(battle.state) : null,
    advance(ticks) {
      if (!Number.isSafeInteger(ticks) || ticks < 0 || ticks > 12_000) {
        throw new RangeError('Expected between 0 and 12000 fixed steps.');
      }
      advance(ticks);
      render();
    },
  } satisfies BattleTestControls : undefined;
  if (testControls) window.__pirateBattleTest = testControls;

  present();
  return {
    controller,
    frame(elapsedMs: number) {
      if (battle?.state.phase !== 'playing') return;
      const state = battle.state;
      profile?.frame?.(profileTick, state.enemies.length, state.projectiles.length, state.effects.length);
      pendingSeconds += elapsedMs / 1000;
      // Bound work per frame while retaining the remainder for the next frame.
      const steps = Math.min(12, Math.floor((pendingSeconds + 1e-9) / BATTLE_STEP_SECONDS));
      if (steps > 0) {
        pendingSeconds = Math.max(0, pendingSeconds - steps * BATTLE_STEP_SECONDS);
        advance(steps);
      }
    },
    dispose() {
      stopActivePlay();
      if (testControls && window.__pirateBattleTest === testControls) {
        delete window.__pirateBattleTest;
      }
      battle = null;
    },
  };
}
