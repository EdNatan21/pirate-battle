import { Application } from 'pixi.js';
import { retainArenaTextures } from '../assets/arena-assets';
import { gameConfig } from '../config/game-config';
import { createArenaScene } from './arena-scene';
import { createBattleRuntime } from './battle-runtime';
import type { ArenaController, BattleHudSnapshot } from './battle-runtime';
import type { BattleSound } from '../simulation/battle';

export type { ArenaController, BattleHudSnapshot } from './battle-runtime';

type ArenaState = 'ready' | 'error';

export function mountArena(
  host: HTMLElement,
  publish: (state: ArenaState) => void,
  onController: (controller: ArenaController) => void = () => {},
  onSnapshot: (snapshot: BattleHudSnapshot) => void = () => {},
  playSound: (sound: BattleSound) => void = () => {},
) {
  const app = new Application();
  let active = true;
  let starting = true;
  let resizeObserver: ResizeObserver | undefined;
  let removeWindowListener: (() => void) | undefined;
  let lease: ReturnType<typeof retainArenaTextures> | undefined;
  let disposeBattle: (() => void) | undefined;

  function disposeResources() {
    resizeObserver?.disconnect();
    resizeObserver = undefined;
    removeWindowListener?.();
    removeWindowListener = undefined;
    disposeBattle?.();
    disposeBattle = undefined;

    if (app.renderer) {
      app.destroy({ removeView: true }, { children: true });
    }

    if (lease) {
      void lease.release();
      lease = undefined;
    }
  }

  async function start() {
    // Strict Mode can discard this mount before any browser resources are needed.
    await Promise.resolve();
    if (!active) {
      return;
    }

    try {
      lease = retainArenaTextures();
      const textures = await lease.textures;
      if (!active) {
        return;
      }

      await app.init({
        autoStart: false,
        autoDensity: true,
        preference: 'webgl',
        background: 0x10374a,
        antialias: true,
        width: 1,
        height: 1,
      });

      if (!active) {
        return;
      }

      const scene = createArenaScene(textures);
      app.stage.addChild(scene.container);
      const profile = import.meta.env.MODE === 'profile' ? window.__pirateBattleProfile : undefined;
      if (profile) {
        profile.resources = () => ({
          tickerStarted: app.ticker.started,
          tickerListeners: app.ticker.count,
          stageChildren: app.stage.children.length,
          textures: Object.keys(textures).length,
          dynamicViews: scene.dynamicViews(),
        });
      }
      const runtime = createBattleRuntime(
        scene.draw,
        () => app.render(),
        (running) => running ? app.start() : app.stop(),
        onSnapshot,
        playSound,
        profile,
      );
      const onTick = () => runtime.frame(app.ticker.elapsedMS);
      app.ticker.add(onTick);
      disposeBattle = () => {
        if (profile) delete profile.resources;
        runtime.dispose();
        app.ticker.remove(onTick);
      };
      app.canvas.setAttribute('role', 'img');
      app.canvas.setAttribute('aria-label', 'Naval arena');
      host.append(app.canvas);

      function renderViewport() {
        const { width: hostWidth, height: hostHeight } = host.getBoundingClientRect();
        if (hostWidth < 1 || hostHeight < 1) {
          return;
        }

        const width = Math.round(hostWidth);
        const height = Math.round(hostHeight);
        const scale = Math.min(width / gameConfig.arena.width, height / gameConfig.arena.height);

        app.renderer.resize(width, height, Math.min(window.devicePixelRatio || 1, 2));
        scene.container.scale.set(scale);
        scene.container.position.set(
          (width - gameConfig.arena.width * scale) / 2,
          (height - gameConfig.arena.height * scale) / 2,
        );
        app.render();
      }

      renderViewport();
      resizeObserver = new ResizeObserver(renderViewport);
      resizeObserver.observe(host);
      window.addEventListener('resize', renderViewport);
      removeWindowListener = () => window.removeEventListener('resize', renderViewport);
      onController(runtime.controller);
      publish('ready');
    } catch {
      disposeResources();
      if (active) {
        publish('error');
      }
    } finally {
      if (!active) {
        disposeResources();
      }
      starting = false;
    }
  }

  void start();

  return () => {
    active = false;
    if (!starting) {
      disposeResources();
    }
  };
}
